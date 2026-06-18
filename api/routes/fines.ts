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

  const { page = 1, pageSize = 20, paid, readerId, type } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (userRole !== 'librarian') {
    conditions.push('f.reader_id = ?')
    params.push(userId)
  } else if (readerId) {
    conditions.push('f.reader_id = ?')
    params.push(parseInt(readerId as string, 10))
  }

  if (paid !== undefined && paid !== '') {
    conditions.push('f.paid = ?')
    params.push(paid === 'true' || paid === '1' ? 1 : 0)
  }

  if (type) {
    conditions.push('f.type = ?')
    params.push(type as string)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countSql = `SELECT COUNT(*) as total FROM fines f ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT f.*, u.name as reader_name, u.username as reader_username,
           b.borrow_date, b.due_date, b.return_date,
           c.barcode, c.book_id, bk.title, bk.isbn
    FROM fines f
    INNER JOIN users u ON f.reader_id = u.id
    LEFT JOIN borrows b ON f.borrow_id = b.id
    LEFT JOIN copies c ON b.copy_id = c.id
    LEFT JOIN books bk ON c.book_id = bk.id
    ${whereClause}
    ORDER BY f.created_at DESC
    LIMIT ? OFFSET ?
  `
  const rows = db.prepare(sql).all(...params, limit, offset)

  const summarySql = `
    SELECT
      SUM(CASE WHEN paid = 0 THEN amount ELSE 0 END) as unpaid_total,
      SUM(CASE WHEN paid = 1 THEN amount ELSE 0 END) as paid_total,
      COUNT(*) as total_count,
      SUM(CASE WHEN paid = 0 THEN 1 ELSE 0 END) as unpaid_count
    FROM fines f
    ${whereClause}
  `
  const summary = db.prepare(summarySql).get(...params) as any

  res.json({
    success: true,
    data: {
      list: rows,
      total: countResult.total,
      page: parseInt(page as string),
      pageSize: limit,
      summary: {
        unpaidTotal: summary.unpaid_total || 0,
        paidTotal: summary.paid_total || 0,
        totalCount: summary.total_count || 0,
        unpaidCount: summary.unpaid_count || 0,
      },
    },
  })
})

router.post('/:id/pay', (req: Request, res: Response): void => {
  const userId = getUserId(req)
  const userRole = getUserRole(req)

  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return
  }

  const fineId = parseInt(req.params.id, 10)
  const fine = db.prepare('SELECT * FROM fines WHERE id = ?').get(fineId) as any

  if (!fine) {
    res.status(404).json({ success: false, error: '欠费记录不存在' })
    return
  }

  if (fine.reader_id !== userId && userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  if (fine.paid) {
    res.status(400).json({ success: false, error: '该欠费已缴纳' })
    return
  }

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE fines SET paid = 1, paid_at = datetime('now') WHERE id = ?"
    ).run(fineId)
  })
  tx()

  res.json({ success: true, message: '缴费成功', data: { paidAmount: fine.amount } })
})

export default router
