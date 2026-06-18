import { Router, type Request, type Response } from 'express'
import bcrypt from 'bcryptjs'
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

  const userRole = getUserRole(req)
  const { page = 1, pageSize = 20, keyword } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  if (userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const conditions: string[] = ["role = 'reader'"]
  const params: (string | number)[] = []

  if (keyword) {
    const kw = `%${keyword}%`
    conditions.push('(username LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ?)')
    params.push(kw, kw, kw, kw)
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`

  const countSql = `SELECT COUNT(*) as total FROM users ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT
      u.id, u.username, u.name, u.email, u.phone, u.role, u.created_at,
      (SELECT COUNT(*) FROM borrows bw WHERE bw.reader_id = u.id AND bw.status = 'borrowing') as borrow_count,
      (SELECT COUNT(*) FROM borrows bw WHERE bw.reader_id = u.id) as total_borrow_count,
      (SELECT COALESCE(SUM(amount), 0) FROM fines f WHERE f.reader_id = u.id AND f.paid = 0) as unpaid_fine,
      (SELECT COUNT(*) FROM fines f WHERE f.reader_id = u.id AND f.paid = 0) as unpaid_fine_count,
      (SELECT COUNT(*) FROM reservations r WHERE r.reader_id = u.id AND r.status = 'waiting') as reservation_count
    FROM users u
    ${whereClause}
    ORDER BY u.created_at DESC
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

  const readerId = parseInt(req.params.id, 10)
  const userId = getUserId(req)
  const userRole = getUserRole(req)

  if (readerId !== userId && userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const reader = db.prepare(`
    SELECT
      u.id, u.username, u.name, u.email, u.phone, u.role, u.created_at,
      (SELECT COUNT(*) FROM borrows bw WHERE bw.reader_id = u.id AND bw.status = 'borrowing') as borrow_count,
      (SELECT COUNT(*) FROM borrows bw WHERE bw.reader_id = u.id) as total_borrow_count,
      (SELECT COALESCE(SUM(amount), 0) FROM fines f WHERE f.reader_id = u.id AND f.paid = 0) as unpaid_fine,
      (SELECT COUNT(*) FROM fines f WHERE f.reader_id = u.id AND f.paid = 0) as unpaid_fine_count,
      (SELECT COUNT(*) FROM reservations r WHERE r.reader_id = u.id AND r.status = 'waiting') as reservation_count
    FROM users u
    WHERE u.id = ? AND u.role = 'reader'
  `).get(readerId) as any

  if (!reader) {
    res.status(404).json({ success: false, error: '读者不存在' })
    return
  }

  const recentBorrows = db.prepare(`
    SELECT bw.*, c.barcode, bk.title, bk.isbn, bk.cover_url
    FROM borrows bw
    INNER JOIN copies c ON bw.copy_id = c.id
    INNER JOIN books bk ON c.book_id = bk.id
    WHERE bw.reader_id = ?
    ORDER BY bw.borrow_date DESC
    LIMIT 10
  `).all(readerId)

  const recentReservations = db.prepare(`
    SELECT r.*, bk.title, bk.isbn, bk.cover_url, bk.author
    FROM reservations r
    INNER JOIN books bk ON r.book_id = bk.id
    WHERE r.reader_id = ?
    ORDER BY r.created_at DESC
    LIMIT 10
  `).all(readerId)

  const recentFines = db.prepare(`
    SELECT f.*, c.barcode, bk.title
    FROM fines f
    LEFT JOIN borrows bw ON f.borrow_id = bw.id
    LEFT JOIN copies c ON bw.copy_id = c.id
    LEFT JOIN books bk ON c.book_id = bk.id
    WHERE f.reader_id = ?
    ORDER BY f.created_at DESC
    LIMIT 10
  `).all(readerId)

  res.json({
    success: true,
    data: {
      ...reader,
      recentBorrows,
      recentReservations,
      recentFines,
    },
  })
})

router.post('/', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const { username, password, name, email, phone } = req.body

  if (!username || !password || !name) {
    res.status(400).json({ success: false, error: '缺少必要参数' })
    return
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
  if (existing) {
    res.status(400).json({ success: false, error: '用户名已存在' })
    return
  }

  if (email) {
    const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (existingEmail) {
      res.status(400).json({ success: false, error: '邮箱已存在' })
      return
    }
  }

  const passwordHash = bcrypt.hashSync(password, 10)

  const result = db.prepare(
    'INSERT INTO users (username, password_hash, name, role, email, phone) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(username, passwordHash, name, 'reader', email || null, phone || null)

  res.json({ success: true, message: '读者创建成功', data: { id: result.lastInsertRowid } })
})

router.put('/:id', (req: Request, res: Response): void => {
  if (!requireAuth(req, res)) return

  const readerId = parseInt(req.params.id, 10)
  const userId = getUserId(req)
  const userRole = getUserRole(req)

  if (readerId !== userId && userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const reader = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(readerId, 'reader')
  if (!reader) {
    res.status(404).json({ success: false, error: '读者不存在' })
    return
  }

  const { name, email, phone, password } = req.body

  const updates: string[] = []
  const params: (string | number)[] = []

  if (name !== undefined) {
    updates.push('name = ?')
    params.push(name)
  }

  if (email !== undefined) {
    if (email) {
      const existing = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, readerId)
      if (existing) {
        res.status(400).json({ success: false, error: '邮箱已存在' })
        return
      }
    }
    updates.push('email = ?')
    params.push(email || null)
  }

  if (phone !== undefined) {
    updates.push('phone = ?')
    params.push(phone || null)
  }

  if (password !== undefined && userRole === 'librarian') {
    const passwordHash = bcrypt.hashSync(password, 10)
    updates.push('password_hash = ?')
    params.push(passwordHash)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: '没有需要更新的字段' })
    return
  }

  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params, readerId)

  res.json({ success: true, message: '更新成功' })
})

router.delete('/:id', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const readerId = parseInt(req.params.id, 10)
  const reader = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(readerId, 'reader')

  if (!reader) {
    res.status(404).json({ success: false, error: '读者不存在' })
    return
  }

  const activeBorrows = db.prepare(
    "SELECT COUNT(*) as count FROM borrows WHERE reader_id = ? AND status = 'borrowing'"
  ).get(readerId) as { count: number }
  if (activeBorrows.count > 0) {
    res.status(400).json({ success: false, error: '该读者有未归还的图书，无法删除' })
    return
  }

  const unpaidFines = db.prepare(
    "SELECT COUNT(*) as count FROM fines WHERE reader_id = ? AND paid = 0"
  ).get(readerId) as { count: number }
  if (unpaidFines.count > 0) {
    res.status(400).json({ success: false, error: '该读者存在未缴纳的欠费，无法删除' })
    return
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(readerId)

  res.json({ success: true, message: '删除成功' })
})

export default router
