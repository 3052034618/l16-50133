import { Router, type Request, type Response } from 'express'
import { db } from '../db/database.js'

const router = Router()

const getUserId = (req: Request): number | null => {
  const header = req.headers['x-user-id']
  return header ? parseInt(header as string, 10) : null
}

const getUserRole = (req: Request): string | null => {
  return (req.headers['x-user-role'] as string) || null
}

router.get('/', (req: Request, res: Response): void => {
  const userId = getUserId(req)
  const userRole = getUserRole(req)

  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return
  }

  const { page = 1, pageSize = 20, status, type, readerId, copyId } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (userRole !== 'librarian') {
    conditions.push('d.reader_id = ?')
    params.push(userId)
  } else if (readerId) {
    conditions.push('d.reader_id = ?')
    params.push(parseInt(readerId as string, 10))
  }

  if (status) {
    conditions.push('d.status = ?')
    params.push(status as string)
  }

  if (type) {
    conditions.push('d.type = ?')
    params.push(type as string)
  }

  if (copyId) {
    conditions.push('d.copy_id = ?')
    params.push(parseInt(copyId as string, 10))
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countSql = `SELECT COUNT(*) as total FROM damage_records d ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT d.*, u.name as reader_name, u.username as reader_username,
           c.barcode, c.book_id, c.location, c.status as copy_status,
           bk.title, bk.isbn, bk.author
    FROM damage_records d
    INNER JOIN users u ON d.reader_id = u.id
    INNER JOIN copies c ON d.copy_id = c.id
    INNER JOIN books bk ON c.book_id = bk.id
    ${whereClause}
    ORDER BY d.reported_at DESC
    LIMIT ? OFFSET ?
  `
  const rows = db.prepare(sql).all(...params, limit, offset)

  res.json({
    success: true,
    data: {
      list: rows,
      total: countResult.total,
      page: parseInt(page as string),
      pageSize: limit,
    },
  })
})

router.post('/', (req: Request, res: Response): void => {
  const userRole = getUserRole(req)
  if (userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const { copyId, readerId, type, severity, description, compensationAmount } = req.body

  if (!copyId || !readerId || !type || !severity || compensationAmount === undefined) {
    res.status(400).json({ success: false, error: '缺少必要参数' })
    return
  }

  const copy = db.prepare('SELECT * FROM copies WHERE id = ?').get(copyId) as any
  if (!copy) {
    res.status(404).json({ success: false, error: '馆藏不存在' })
    return
  }

  const reader = db.prepare('SELECT id, role FROM users WHERE id = ?').get(readerId) as any
  if (!reader || reader.role !== 'reader') {
    res.status(404).json({ success: false, error: '读者不存在' })
    return
  }

  const tx = db.transaction(() => {
    const result = db.prepare(
      `INSERT INTO damage_records (copy_id, reader_id, type, severity, description, compensation_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, 'reported')`
    ).run(copyId, readerId, type, severity, description || '', compensationAmount)

    if (type === 'lost') {
      db.prepare("UPDATE copies SET status = 'lost' WHERE id = ?").run(copyId)
    } else if (type === 'damage') {
      db.prepare("UPDATE copies SET status = 'damaged' WHERE id = ?").run(copyId)
    }

    db.prepare(
      "INSERT INTO fines (reader_id, type, amount, paid, description) VALUES (?, ?, ?, 0, ?)"
    ).run(
      readerId,
      type === 'lost' ? 'lost' : 'damage',
      compensationAmount,
      `${type === 'lost' ? '遗失' : '损坏'}赔偿：${description || ''}`
    )

    if (copy.status === 'borrowed') {
      db.prepare(
        "UPDATE borrows SET status = 'returned', return_date = datetime('now') WHERE copy_id = ? AND status IN ('borrowing', 'overdue')"
      ).run(copyId)
    }
  })
  tx()

  res.json({ success: true, message: '登记成功' })
})

router.put('/:id', (req: Request, res: Response): void => {
  const userRole = getUserRole(req)
  if (userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const recordId = parseInt(req.params.id, 10)
  const record = db.prepare('SELECT * FROM damage_records WHERE id = ?').get(recordId) as any

  if (!record) {
    res.status(404).json({ success: false, error: '记录不存在' })
    return
  }

  const { severity, description, compensationAmount, status } = req.body

  const updates: string[] = []
  const params: (string | number)[] = []

  if (severity) {
    updates.push('severity = ?')
    params.push(severity)
  }
  if (description !== undefined) {
    updates.push('description = ?')
    params.push(description)
  }
  if (compensationAmount !== undefined) {
    updates.push('compensation_amount = ?')
    params.push(compensationAmount)
  }
  if (status) {
    updates.push('status = ?')
    params.push(status)
    if (status === 'resolved' || status === 'paid') {
      updates.push("resolved_at = datetime('now')")
    }
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: '没有需要更新的字段' })
    return
  }

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE damage_records SET ${updates.join(', ')} WHERE id = ?`
    ).run(...params, recordId)

    if (status === 'resolved' && record.type === 'damage') {
      const unresolvedCount = db.prepare(
        "SELECT COUNT(*) as count FROM damage_records WHERE copy_id = ? AND type = 'damage' AND status NOT IN ('resolved', 'paid')"
      ).get(record.copy_id) as { count: number }

      if (unresolvedCount.count === 0) {
        const hasLost = db.prepare(
          "SELECT COUNT(*) as count FROM damage_records WHERE copy_id = ? AND type = 'lost' AND status NOT IN ('resolved', 'paid')"
        ).get(record.copy_id) as { count: number }

        if (hasLost.count === 0) {
          db.prepare("UPDATE copies SET status = 'available' WHERE id = ? AND status = 'damaged'").run(record.copy_id)
        }
      }
    }
  })
  tx()

  res.json({ success: true, message: '更新成功' })
})

export default router
