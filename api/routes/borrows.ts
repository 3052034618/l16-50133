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

  const { page = 1, pageSize = 20, status, readerId } = req.query
  const offset = (parseInt(page as string) - 1) * parseInt(pageSize as string)
  const limit = parseInt(pageSize as string)

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (userRole !== 'librarian') {
    conditions.push('b.reader_id = ?')
    params.push(userId)
  } else if (readerId) {
    conditions.push('b.reader_id = ?')
    params.push(parseInt(readerId as string, 10))
  }

  if (status) {
    conditions.push('b.status = ?')
    params.push(status as string)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countSql = `SELECT COUNT(*) as total FROM borrows b ${whereClause}`
  const countResult = db.prepare(countSql).get(...params) as { total: number }

  const sql = `
    SELECT b.*, c.barcode, c.book_id, bk.title, bk.isbn, u.name as reader_name, u.username as reader_username
    FROM borrows b
    INNER JOIN copies c ON b.copy_id = c.id
    INNER JOIN books bk ON c.book_id = bk.id
    INNER JOIN users u ON b.reader_id = u.id
    ${whereClause}
    ORDER BY b.borrow_date DESC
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

  const { copyId, readerId } = req.body
  if (!copyId || !readerId) {
    res.status(400).json({ success: false, error: '缺少必要参数' })
    return
  }

  const copy = db.prepare('SELECT * FROM copies WHERE id = ?').get(copyId) as any
  if (!copy) {
    res.status(404).json({ success: false, error: '馆藏不存在' })
    return
  }
  if (copy.status !== 'available') {
    res.status(400).json({ success: false, error: `该馆藏当前状态为${copy.status}，无法借出` })
    return
  }

  const reader = db.prepare('SELECT id, role FROM users WHERE id = ?').get(readerId) as any
  if (!reader || reader.role !== 'reader') {
    res.status(404).json({ success: false, error: '读者不存在' })
    return
  }

  const unpaidFines = db.prepare(
    "SELECT COUNT(*) as count FROM fines WHERE reader_id = ? AND paid = 0"
  ).get(readerId) as { count: number }
  if (unpaidFines.count > 0) {
    res.status(400).json({ success: false, error: '读者存在未缴纳的欠费，请先处理' })
    return
  }

  const borrowCount = db.prepare(
    "SELECT COUNT(*) as count FROM borrows WHERE reader_id = ? AND status = 'borrowing'"
  ).get(readerId) as { count: number }
  if (borrowCount.count >= 5) {
    res.status(400).json({ success: false, error: '读者借阅数量已达上限（5本）' })
    return
  }

  const tx = db.transaction(() => {
    db.prepare(
      "INSERT INTO borrows (copy_id, reader_id, borrow_date, due_date, renew_count, max_renew_count, status, renewal_requested, reminder_sent) VALUES (?, ?, datetime('now'), datetime('now', '+30 days'), 0, 2, 'borrowing', 0, 0)"
    ).run(copyId, readerId)

    db.prepare("UPDATE copies SET status = 'borrowed' WHERE id = ?").run(copyId)

    db.prepare('UPDATE books SET borrow_count = borrow_count + 1 WHERE id = ?').run(copy.book_id)

    const queue = db.prepare(
      "SELECT * FROM reservations WHERE book_id = ? AND status = 'waiting' ORDER BY queue_position ASC LIMIT 1"
    ).get(copy.book_id) as any
    if (queue) {
      db.prepare(
        "UPDATE reservations SET status = 'expired', expires_at = datetime('now', '+7 days') WHERE id = ? AND queue_position = ? AND book_id = ?"
      ).run(queue.id, 1, copy.book_id)
    }

    db.prepare(
      "UPDATE reservations SET queue_position = queue_position - 1 WHERE book_id = ? AND status = 'waiting' AND queue_position > ?"
    ).run(copy.book_id, 0)
  })
  tx()

  res.json({ success: true, message: '借出成功' })
})

router.post('/:id/return', (req: Request, res: Response): void => {
  const userRole = getUserRole(req)
  if (userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const borrowId = parseInt(req.params.id, 10)
  const borrow = db.prepare('SELECT * FROM borrows WHERE id = ?').get(borrowId) as any
  if (!borrow) {
    res.status(404).json({ success: false, error: '借阅记录不存在' })
    return
  }
  if (borrow.status === 'returned') {
    res.status(400).json({ success: false, error: '该借阅已归还' })
    return
  }

  const now = new Date()
  const dueDate = new Date(borrow.due_date)
  const overdueDays = Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)))

  const tx = db.transaction(() => {
    db.prepare(
      "UPDATE borrows SET status = 'returned', return_date = datetime('now') WHERE id = ?"
    ).run(borrowId)

    db.prepare("UPDATE copies SET status = 'available' WHERE id = ?").run(borrow.copy_id)

    if (overdueDays > 0) {
      const amount = overdueDays * 1.0
      db.prepare(
        "INSERT INTO fines (borrow_id, reader_id, type, amount, paid, description) VALUES (?, ?, 'overdue', ?, 0, ?)"
      ).run(borrowId, borrow.reader_id, amount, `逾期${overdueDays}天，每日1元`)
    }

    const copy = db.prepare('SELECT book_id FROM copies WHERE id = ?').get(borrow.copy_id) as any
    const bookId = copy.book_id

    const nextReservation = db.prepare(
      "SELECT * FROM reservations WHERE book_id = ? AND status = 'waiting' ORDER BY queue_position ASC LIMIT 1"
    ).get(bookId) as any

    if (nextReservation) {
      db.prepare(
        "UPDATE reservations SET status = 'available', available_at = datetime('now'), expires_at = datetime('now', '+7 days') WHERE id = ?"
      ).run(nextReservation.id)

      db.prepare(
        "INSERT INTO notifications (user_id, type, title, content, read) VALUES (?, 'info', '预约图书已可借阅', ?, 0)"
      ).run(
        nextReservation.reader_id,
        `您预约的图书已归还，请在7天内前来办理借阅手续`
      )
    }
  })
  tx()

  res.json({
    success: true,
    message: '归还成功',
    data: { overdueDays, fine: overdueDays > 0 ? overdueDays * 1.0 : 0 },
  })
})

router.post('/:id/renew', (req: Request, res: Response): void => {
  const userId = getUserId(req)
  if (!userId) {
    res.status(401).json({ success: false, error: '未登录' })
    return
  }

  const borrowId = parseInt(req.params.id, 10)
  const borrow = db.prepare('SELECT * FROM borrows WHERE id = ?').get(borrowId) as any

  if (!borrow) {
    res.status(404).json({ success: false, error: '借阅记录不存在' })
    return
  }
  if (borrow.reader_id !== userId && getUserRole(req) !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }
  if (borrow.status !== 'borrowing') {
    res.status(400).json({ success: false, error: '当前状态不可续借' })
    return
  }
  if (borrow.renew_count >= borrow.max_renew_count) {
    res.status(400).json({ success: false, error: '续借次数已达上限' })
    return
  }
  if (borrow.renewal_requested) {
    res.status(400).json({ success: false, error: '续借申请已提交，等待审核' })
    return
  }

  const copy = db.prepare('SELECT book_id FROM copies WHERE id = ?').get(borrow.copy_id) as any
  const reservationCount = db.prepare(
    "SELECT COUNT(*) as count FROM reservations WHERE book_id = ? AND status = 'waiting'"
  ).get(copy.book_id) as { count: number }

  if (reservationCount.count === 0) {
    db.prepare(
      "UPDATE borrows SET due_date = datetime(due_date, '+30 days'), renew_count = renew_count + 1, renewal_requested = 0, renewal_approved = 1 WHERE id = ?"
    ).run(borrowId)
    res.json({ success: true, message: '续借成功，已延期30天', autoApproved: true })
  } else {
    db.prepare(
      "UPDATE borrows SET renewal_requested = 1, renewal_approved = NULL WHERE id = ?"
    ).run(borrowId)
    res.json({ success: true, message: '续借申请已提交，等待馆员审核', autoApproved: false })
  }
})

router.put('/:id/renew-review', (req: Request, res: Response): void => {
  const userRole = getUserRole(req)
  if (userRole !== 'librarian') {
    res.status(403).json({ success: false, error: '无权限操作' })
    return
  }

  const borrowId = parseInt(req.params.id, 10)
  const { approved } = req.body

  const borrow = db.prepare('SELECT * FROM borrows WHERE id = ?').get(borrowId) as any
  if (!borrow) {
    res.status(404).json({ success: false, error: '借阅记录不存在' })
    return
  }
  if (!borrow.renewal_requested) {
    res.status(400).json({ success: false, error: '该借阅没有待审核的续借申请' })
    return
  }

  if (approved) {
    if (borrow.renew_count >= borrow.max_renew_count) {
      res.status(400).json({ success: false, error: '续借次数已达上限' })
      return
    }
    db.prepare(
      "UPDATE borrows SET due_date = datetime(due_date, '+30 days'), renew_count = renew_count + 1, renewal_requested = 0, renewal_approved = 1 WHERE id = ?"
    ).run(borrowId)
    res.json({ success: true, message: '续借审核通过，已延期30天' })
  } else {
    db.prepare(
      "UPDATE borrows SET renewal_requested = 0, renewal_approved = 0 WHERE id = ?"
    ).run(borrowId)
    res.json({ success: true, message: '续借审核未通过' })
  }
})

export default router
