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

const requireLibrarian = (req: Request, res: Response): boolean => {
  const role = getUserRole(req)
  if (role !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return false
  }
  return true
}

const requireAuth = (req: Request, res: Response): boolean => {
  const userId = getUserId(req)
  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return false
  }
  return true
}

router.get('/', (req: Request, res: Response): void => {
  if (!requireAuth(req, res)) return

  const { page = 1, pageSize = 20, bookId, status, barcode } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (bookId) {
    conditions.push('c.book_id = ?')
    params.push(parseInt(bookId as string, 10))
  }

  if (status) {
    conditions.push('c.status = ?')
    params.push(status as string)
  }

  if (barcode) {
    conditions.push('c.barcode LIKE ?')
    params.push(`%${barcode}%`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countSql = `SELECT COUNT(*) as total FROM copies c ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT c.*, bk.title, bk.isbn, bk.author, bk.category, bk.cover_url
    FROM copies c
    INNER JOIN books bk ON c.book_id = bk.id
    ${whereClause}
    ORDER BY c.created_at DESC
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

router.get('/:id', (req: Request, res: Response): void => {
  if (!requireAuth(req, res)) return

  const copyId = parseInt(req.params.id, 10)
  const row = db.prepare(`
    SELECT c.*, bk.title, bk.isbn, bk.author, bk.publisher, bk.category, bk.cover_url, bk.description
    FROM copies c
    INNER JOIN books bk ON c.book_id = bk.id
    WHERE c.id = ?
  `).get(copyId) as any

  if (!row) {
    res.status(404).json({ success: false, error: '馆藏不存在' })
    return
  }

  const borrowHistory = db.prepare(`
    SELECT bw.*, u.name as reader_name
    FROM borrows bw
    INNER JOIN users u ON bw.reader_id = u.id
    WHERE bw.copy_id = ?
    ORDER BY bw.borrow_date DESC
    LIMIT 10
  `).all(copyId)

  res.json({
    success: true,
    data: {
      ...row,
      borrowHistory,
    },
  })
})

router.post('/', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const { bookId, barcode, location, status = 'available' } = req.body

  if (!bookId || !barcode) {
    res.status(400).json({ success: false, error: '缺少必要参数' })
    return
  }

  const book = db.prepare('SELECT id FROM books WHERE id = ?').get(bookId)
  if (!book) {
    res.status(404).json({ success: false, error: '书目不存在' })
    return
  }

  const existing = db.prepare('SELECT id FROM copies WHERE barcode = ?').get(barcode)
  if (existing) {
    res.status(400).json({ success: false, error: '条码号已存在' })
    return
  }

  const validStatuses = ['available', 'borrowed', 'reserved', 'damaged', 'lost']
  if (!validStatuses.includes(status)) {
    res.status(400).json({ success: false, error: '无效的馆藏状态' })
    return
  }

  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO copies (book_id, barcode, location, status) VALUES (?, ?, ?, ?)'
    ).run(bookId, barcode, location || '', status)
  })
  tx()

  res.json({ success: true, message: '馆藏添加成功' })
})

router.put('/:id', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const copyId = parseInt(req.params.id, 10)
  const copy = db.prepare('SELECT * FROM copies WHERE id = ?').get(copyId) as any

  if (!copy) {
    res.status(404).json({ success: false, error: '馆藏不存在' })
    return
  }

  const { barcode, location, status } = req.body

  const updates: string[] = []
  const params: (string | number)[] = []

  if (barcode !== undefined) {
    const existing = db.prepare('SELECT id FROM copies WHERE barcode = ? AND id != ?').get(barcode, copyId)
    if (existing) {
      res.status(400).json({ success: false, error: '条码号已存在' })
      return
    }
    updates.push('barcode = ?')
    params.push(barcode)
  }

  if (location !== undefined) {
    updates.push('location = ?')
    params.push(location)
  }

  if (status !== undefined) {
    const validStatuses = ['available', 'borrowed', 'reserved', 'damaged', 'lost']
    if (!validStatuses.includes(status)) {
      res.status(400).json({ success: false, error: '无效的馆藏状态' })
      return
    }
    updates.push('status = ?')
    params.push(status)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: '没有需要更新的字段' })
    return
  }

  db.prepare(`UPDATE copies SET ${updates.join(', ')} WHERE id = ?`).run(...params, copyId)

  res.json({ success: true, message: '更新成功' })
})

router.delete('/:id', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const copyId = parseInt(req.params.id, 10)
  const copy = db.prepare('SELECT * FROM copies WHERE id = ?').get(copyId) as any

  if (!copy) {
    res.status(404).json({ success: false, error: '馆藏不存在' })
    return
  }

  if (copy.status === 'borrowed') {
    res.status(400).json({ success: false, error: '该馆藏正在借阅中，无法删除' })
    return
  }

  db.prepare('DELETE FROM copies WHERE id = ?').run(copyId)

  res.json({ success: true, message: '删除成功' })
})

export default router
