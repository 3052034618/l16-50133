import { Router, type Request, type Response } from 'express'
import { db } from '../db/database.js'

const router = Router()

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

router.get('/overview', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const todayStart = "datetime('now', 'start of day')"
  const monthStart = "datetime('now', 'start of month')"

  const stats = {} as any

  const bookStats = db.prepare(`
    SELECT
      COUNT(DISTINCT b.id) as total_books,
      COUNT(c.id) as total_copies,
      SUM(CASE WHEN c.status = 'available' THEN 1 ELSE 0 END) as available_copies,
      SUM(CASE WHEN c.status = 'borrowed' THEN 1 ELSE 0 END) as borrowed_copies,
      SUM(CASE WHEN c.status = 'reserved' THEN 1 ELSE 0 END) as reserved_copies,
      SUM(CASE WHEN c.status = 'damaged' THEN 1 ELSE 0 END) as damaged_copies,
      SUM(CASE WHEN c.status = 'lost' THEN 1 ELSE 0 END) as lost_copies
    FROM books b
    LEFT JOIN copies c ON b.id = c.book_id
  `).get() as any

  const readerStats = db.prepare(`
    SELECT
      COUNT(*) as total_readers,
      COUNT(DISTINCT CASE WHEN bw.borrow_date >= ${monthStart} THEN bw.reader_id END) as active_readers
    FROM users u
    LEFT JOIN borrows bw ON u.id = bw.reader_id
    WHERE u.role = 'reader'
  `).get() as any

  const borrowStats = db.prepare(`
    SELECT
      COUNT(*) as total_borrows,
      SUM(CASE WHEN borrow_date >= ${todayStart} THEN 1 ELSE 0 END) as borrows_today,
      SUM(CASE WHEN borrow_date >= ${monthStart} THEN 1 ELSE 0 END) as borrows_this_month,
      SUM(CASE WHEN return_date >= ${todayStart} THEN 1 ELSE 0 END) as returns_today,
      SUM(CASE WHEN status = 'overdue' THEN 1 ELSE 0 END) as overdue_count
    FROM borrows
  `).get() as any

  const reservationStats = db.prepare(`
    SELECT
      COUNT(*) as total_reservations,
      SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END) as pending_reservations
    FROM reservations
  `).get() as any

  const fineStats = db.prepare(`
    SELECT
      COUNT(*) as total_fines,
      SUM(amount) as total_fines_amount,
      SUM(CASE WHEN paid = 0 THEN 1 ELSE 0 END) as unpaid_fine_count,
      SUM(CASE WHEN paid = 0 THEN amount ELSE 0 END) as unpaid_fines
    FROM fines
  `).get() as any

  const pendingRenewals = db.prepare(
    "SELECT COUNT(*) as count FROM borrows WHERE renewal_requested = 1 AND renewal_approved IS NULL"
  ).get() as { count: number }

  const pendingDamages = db.prepare(
    "SELECT COUNT(*) as count FROM damage_records WHERE status IN ('reported', 'pending')"
  ).get() as { count: number }

  stats.totalBooks = bookStats.total_books || 0
  stats.totalCopies = bookStats.total_copies || 0
  stats.availableCopies = bookStats.available_copies || 0
  stats.borrowedCopies = bookStats.borrowed_copies || 0
  stats.reservedCopies = bookStats.reserved_copies || 0
  stats.damagedCopies = bookStats.damaged_copies || 0
  stats.lostCopies = bookStats.lost_copies || 0
  stats.totalReaders = readerStats.total_readers || 0
  stats.activeReaders = readerStats.active_readers || 0
  stats.totalBorrows = borrowStats.total_borrows || 0
  stats.borrowsToday = borrowStats.borrows_today || 0
  stats.borrowsThisMonth = borrowStats.borrows_this_month || 0
  stats.returnsToday = borrowStats.returns_today || 0
  stats.overdueCount = borrowStats.overdue_count || 0
  stats.totalReservations = reservationStats.total_reservations || 0
  stats.pendingReservations = reservationStats.pending_reservations || 0
  stats.totalFines = fineStats.total_fines_amount || 0
  stats.unpaidFines = fineStats.unpaid_fines || 0
  stats.unpaidFineCount = fineStats.unpaid_fine_count || 0
  stats.pendingRenewals = pendingRenewals.count || 0
  stats.pendingDamageRecords = pendingDamages.count || 0

  res.json({ success: true, data: stats })
})

router.get('/borrow-frequency', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const days = 30
  const result: { date: string; count: number }[] = []

  for (let i = days - 1; i >= 0; i--) {
    const dateRow = db.prepare(`
      SELECT
        date('now', ?) as date,
        COUNT(*) as count
      FROM borrows
      WHERE date(borrow_date) = date('now', ?)
    `).get(`-${i} days`, `-${i} days`) as any
    result.push({
      date: dateRow.date,
      count: dateRow.count || 0,
    })
  }

  res.json({ success: true, data: result })
})

router.get('/hot-books', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const limit = parseInt((req.query.limit as string) || '10', 10)

  const rows = db.prepare(`
    SELECT
      b.id as book_id,
      b.title,
      b.author,
      b.category,
      b.borrow_count,
      COUNT(bw.id) as recent_borrow_count
    FROM books b
    LEFT JOIN copies c ON b.id = c.book_id
    LEFT JOIN borrows bw ON c.id = bw.copy_id AND bw.borrow_date >= datetime('now', '-30 days')
    GROUP BY b.id
    ORDER BY b.borrow_count DESC
    LIMIT ?
  `).all(limit) as any[]

  const result = rows.map((row, index) => ({
    rank: index + 1,
    bookId: row.book_id,
    title: row.title,
    author: row.author,
    borrowCount: row.borrow_count || 0,
    recentBorrowCount: row.recent_borrow_count || 0,
    category: row.category,
  }))

  res.json({ success: true, data: result })
})

router.get('/idle-books', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const limit = parseInt((req.query.limit as string) || '50', 10)
  const idleDays = parseInt((req.query.days as string) || '90', 10)

  const rows = db.prepare(`
    SELECT
      b.id as book_id,
      b.title,
      b.author,
      b.category,
      (SELECT COUNT(*) FROM copies c WHERE c.book_id = b.id) as total_copies,
      MAX(bw.return_date) as last_borrow_date,
      CAST((julianday('now') - julianday(COALESCE(MAX(bw.return_date), b.created_at))) AS INTEGER) as idle_days
    FROM books b
    LEFT JOIN copies c ON b.id = c.book_id
    LEFT JOIN borrows bw ON c.id = bw.copy_id
    GROUP BY b.id
    HAVING idle_days >= ?
    ORDER BY idle_days DESC
    LIMIT ?
  `).all(idleDays, limit) as any[]

  const result = rows.map((row) => ({
    bookId: row.book_id,
    title: row.title,
    author: row.author,
    lastBorrowDate: row.last_borrow_date,
    idleDays: row.idle_days,
    totalCopies: row.total_copies || 0,
    category: row.category,
  }))

  res.json({ success: true, data: result })
})

router.get('/category', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const rows = db.prepare(`
    SELECT
      b.category,
      COUNT(bw.id) as borrow_count
    FROM books b
    LEFT JOIN copies c ON b.id = c.book_id
    LEFT JOIN borrows bw ON c.id = bw.copy_id
    WHERE b.category IS NOT NULL AND b.category != ''
    GROUP BY b.category
    ORDER BY borrow_count DESC
  `).all() as any[]

  const totalBorrows = rows.reduce((sum, r) => sum + (r.borrow_count || 0), 0)

  const result = rows.map((row) => ({
    category: row.category,
    borrowCount: row.borrow_count || 0,
    percentage: totalBorrows > 0 ? Math.round((row.borrow_count / totalBorrows) * 10000) / 100 : 0,
  }))

  res.json({ success: true, data: result })
})

router.get('/procurement', (req: Request, res: Response): void => {
  if (!requireLibrarian(req, res)) return

  const suggestions: any[] = []

  const highDemand = db.prepare(`
    SELECT
      b.id as book_id,
      b.isbn,
      b.title,
      b.author,
      b.category,
      b.publisher,
      COUNT(DISTINCT bw.id) as borrow_count_last_30_days,
      (SELECT COUNT(*) FROM copies c WHERE c.book_id = b.id) as current_copies
    FROM books b
    LEFT JOIN copies c ON b.id = c.book_id
    LEFT JOIN borrows bw ON c.id = bw.copy_id AND bw.borrow_date >= datetime('now', '-30 days')
    GROUP BY b.id
    HAVING borrow_count_last_30_days > 5 AND current_copies <= 2
    ORDER BY borrow_count_last_30_days DESC
    LIMIT 10
  `).all() as any[]

  highDemand.forEach((row) => {
    suggestions.push({
      bookId: row.book_id,
      isbn: row.isbn,
      title: row.title,
      author: row.author,
      category: row.category,
      publisher: row.publisher,
      reason: 'high_demand',
      borrowCountLast30Days: row.borrow_count_last_30_days,
      currentCopies: row.current_copies,
      suggestedCopies: row.current_copies + 2,
      priority: row.borrow_count_last_30_days > 10 ? 'high' : 'medium',
      estimatedPrice: 45.0,
      createdAt: new Date().toISOString(),
    })
  })

  const reservationBacklog = db.prepare(`
    SELECT
      b.id as book_id,
      b.isbn,
      b.title,
      b.author,
      b.category,
      b.publisher,
      COUNT(r.id) as reservation_count,
      (SELECT COUNT(*) FROM copies c WHERE c.book_id = b.id) as current_copies
    FROM books b
    INNER JOIN reservations r ON b.id = r.book_id AND r.status = 'waiting'
    GROUP BY b.id
    HAVING reservation_count >= 2
    ORDER BY reservation_count DESC
    LIMIT 10
  `).all() as any[]

  reservationBacklog.forEach((row) => {
    if (!suggestions.find((s) => s.bookId === row.book_id)) {
      suggestions.push({
        bookId: row.book_id,
        isbn: row.isbn,
        title: row.title,
        author: row.author,
        category: row.category,
        publisher: row.publisher,
        reason: 'reservation_backlog',
        reservationCount: row.reservation_count,
        currentCopies: row.current_copies,
        suggestedCopies: Math.ceil(row.reservation_count / 2),
        priority: 'high',
        estimatedPrice: 45.0,
        createdAt: new Date().toISOString(),
      })
    }
  })

  const lowStock = db.prepare(`
    SELECT
      b.id as book_id,
      b.isbn,
      b.title,
      b.author,
      b.category,
      b.publisher,
      b.borrow_count,
      (SELECT COUNT(*) FROM copies c WHERE c.book_id = b.id) as current_copies
    FROM books b
    HAVING current_copies = 1 AND borrow_count > 20
    ORDER BY borrow_count DESC
    LIMIT 10
  `).all() as any[]

  lowStock.forEach((row) => {
    if (!suggestions.find((s) => s.bookId === row.book_id)) {
      suggestions.push({
        bookId: row.book_id,
        isbn: row.isbn,
        title: row.title,
        author: row.author,
        category: row.category,
        publisher: row.publisher,
        reason: 'low_stock',
        currentCopies: row.current_copies,
        suggestedCopies: 3,
        priority: 'medium',
        estimatedPrice: 40.0,
        createdAt: new Date().toISOString(),
      })
    }
  })

  suggestions.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 }
    return priorityOrder[a.priority] - priorityOrder[b.priority]
  })

  res.json({ success: true, data: suggestions })
})

export default router
