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

  const { page = 1, pageSize = 20, status, bookId, readerId } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (userRole !== 'librarian') {
    conditions.push('r.reader_id = ?')
    params.push(userId)
  } else if (readerId) {
    conditions.push('r.reader_id = ?')
    params.push(parseInt(readerId as string, 10))
  }

  if (status) {
    conditions.push('r.status = ?')
    params.push(status as string)
  }

  if (bookId) {
    conditions.push('r.book_id = ?')
    params.push(parseInt(bookId as string, 10))
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countSql = `SELECT COUNT(*) as total FROM reservations r ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT r.*, bk.title, bk.isbn, bk.title, bk.author, bk.cover_url, u.name as reader_name, u.username as reader_username
    FROM reservations r
    INNER JOIN books bk ON r.book_id = bk.id
    INNER JOIN users u ON r.reader_id = u.id
    ${whereClause}
    ORDER BY
      CASE r.status
        WHEN 'available' THEN 0
        WHEN 'waiting' THEN 1
        WHEN 'expired' THEN 2
        WHEN 'borrowed' THEN 3
        WHEN 'cancelled' THEN 4
      END,
      r.created_at DESC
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
  const userId = getUserId(req)
  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return
  }

  const { bookId } = req.body
  if (!bookId) {
    res.status(400).json({ success: false, error: '缺少必要参数' })
    return
  }

  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId) as any
  if (!book) {
    res.status(404).json({ success: false, error: '书目不存在' })
    return
  }

  const existingReservation = db.prepare(
    "SELECT * FROM reservations WHERE book_id = ? AND reader_id = ? AND status IN ('waiting', 'available')"
  ).get(bookId, userId) as any
  if (existingReservation) {
    res.status(400).json({ success: false, error: '您已预约过该书，请勿重复预约' })
    return
  }

  const availableCopies = db.prepare(
    "SELECT COUNT(*) as count FROM copies WHERE book_id = ? AND status = 'available'"
  ).get(bookId) as { count: number }

  if (availableCopies.count > 0) {
    res.status(400).json({ success: false, error: '该书仍有可借馆藏，无需预约' })
    return
  }

  const unpaidFines = db.prepare(
    "SELECT COUNT(*) as count FROM fines WHERE reader_id = ? AND paid = 0"
  ).get(userId) as { count: number }
  if (unpaidFines.count > 0) {
    res.status(400).json({ success: false, error: '您存在未缴纳的欠费，请先处理' })
    return
  }

  const maxQueue = db.prepare(
    "SELECT COALESCE(MAX(queue_position), 0) as max_pos FROM reservations WHERE book_id = ? AND status = 'waiting'"
  ).get(bookId) as { max_pos: number }

  const tx = db.transaction(() => {
    db.prepare(
      "INSERT INTO reservations (book_id, reader_id, queue_position, status) VALUES (?, ?, ?, 'waiting')"
    ).run(bookId, userId, (maxQueue.max_pos || 0) + 1)
  })
  tx()

  res.json({ success: true, message: '预约成功', data: { queuePosition: (maxQueue.max_pos || 0) + 1 } })
})

router.delete('/:id', (req: Request, res: Response): void => {
  const userId = getUserId(req)
  const userRole = getUserRole(req)

  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return
  }

  const reservationId = parseInt(req.params.id, 10)
  const reservation = db.prepare('SELECT * FROM reservations WHERE id = ?').get(reservationId) as any

  if (!reservation) {
    res.status(404).json({ success: false, error: '预约记录不存在' })
    return
  }

  if (reservation.reader_id !== userId && userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  if (reservation.status === 'borrowed' || reservation.status === 'cancelled' || reservation.status === 'expired') {
    res.status(400).json({ success: false, error: '该预约状态不可取消' })
    return
  }

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE reservations SET status = 'cancelled' WHERE id = ?"
    ).run(reservationId)

    if (reservation.status === 'waiting') {
      db.prepare(
        "UPDATE reservations SET queue_position = queue_position - 1 WHERE book_id = ? AND status = 'waiting' AND queue_position > ?"
      ).run(reservation.book_id, reservation.queue_position)
    }
  })
  tx()

  res.json({ success: true, message: '取消预约成功' })
})

export default router
