import { Router, type Request, type Response } from 'express'
import { db } from '../db/database.js'
import { requireLibrarian } from '../middleware/auth.js'

const router = Router()

interface BookRow {
  id: number
  isbn: string | null
  title: string
  author: string
  publisher: string | null
  publish_date: string | null
  pages: number | null
  category: string | null
  description: string | null
  cover_url: string | null
  borrow_count: number
  created_at: string
}

interface CopyRow {
  id: number
  book_id: number
  barcode: string
  location: string | null
  status: 'available' | 'borrowed' | 'reserved' | 'damaged' | 'lost'
  created_at: string
}

interface BookWithCopies extends BookRow {
  totalCopies: number
  availableCopies: number
  copies: CopyRow[]
}

function formatBook(book: BookRow, copies: CopyRow[]): BookWithCopies {
  const totalCopies = copies.length
  const availableCopies = copies.filter((c) => c.status === 'available').length
  return {
    ...book,
    totalCopies,
    availableCopies,
    copies,
  }
}

router.get('/categories', (req: Request, res: Response): void => {
  try {
    const stmt = db.prepare(
      'SELECT DISTINCT category FROM books WHERE category IS NOT NULL AND category != "" ORDER BY category'
    )
    const rows = stmt.all() as { category: string }[]
    const categories = rows.map((r) => r.category)
    res.json({
      success: true,
      data: categories,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: '获取分类列表失败',
    })
  }
})

router.get('/', (req: Request, res: Response): void => {
  const { search, q, category, page = '1', pageSize = '20', limit } = req.query

  const pageNum = Math.max(1, parseInt(page as string, 10))
  const pageSizeNum = Math.min(
    100,
    Math.max(1, parseInt((limit || pageSize) as string, 10))
  )
  const offset = (pageNum - 1) * pageSizeNum
  const searchTerm = (q || search) as string | undefined

  const conditions: string[] = []
  const params: (string | number)[] = []

  if (searchTerm) {
    conditions.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ?)')
    const likeTerm = `%${searchTerm}%`
    params.push(likeTerm, likeTerm, likeTerm)
  }

  if (category) {
    conditions.push('category = ?')
    params.push(category as string)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const countStmt = db.prepare(`SELECT COUNT(*) as count FROM books ${whereClause}`)
  const countResult = countStmt.get(...params) as { count: number }
  const total = countResult.count

  const booksStmt = db.prepare(
    `SELECT * FROM books ${whereClause} ORDER BY borrow_count DESC LIMIT ? OFFSET ?`
  )
  const books = booksStmt.all(...params, pageSizeNum, offset) as BookRow[]

  const bookIds = books.map((b) => b.id)
  let copiesByBookId: Record<number, CopyRow[]> = {}

  if (bookIds.length > 0) {
    const placeholders = bookIds.map(() => '?').join(',')
    const copiesStmt = db.prepare(
      `SELECT * FROM copies WHERE book_id IN (${placeholders}) ORDER BY id`
    )
    const allCopies = copiesStmt.all(...bookIds) as CopyRow[]
    copiesByBookId = {}
    for (const copy of allCopies) {
      if (!copiesByBookId[copy.book_id]) {
        copiesByBookId[copy.book_id] = []
      }
      copiesByBookId[copy.book_id].push(copy)
    }
  }

  const result = books.map((book) => {
    const copies = copiesByBookId[book.id] || []
    return {
      id: book.id,
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publishDate: book.publish_date,
      pages: book.pages,
      category: book.category,
      description: book.description,
      coverUrl: book.cover_url,
      borrowCount: book.borrow_count,
      totalCopies: copies.length,
      availableCopies: copies.filter((c) => c.status === 'available').length,
      createdAt: book.created_at,
    }
  })

  res.json({
    success: true,
    data: {
      books: result,
      total,
    },
  })
})

router.get('/isbn/:isbn', async (req: Request, res: Response): Promise<void> => {
  const { isbn } = req.params

  try {
    const response = await fetch(
      `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`
    )
    const data = (await response.json()) as Record<string, unknown>
    const key = `ISBN:${isbn}`
    const bookData = data[key] as Record<string, unknown> | undefined

    if (!bookData) {
      res.status(404).json({
        success: false,
        error: '未找到该ISBN对应的书目信息',
      })
      return
    }

    const authors = (bookData.authors as Array<{ name: string }> | undefined) || []
    const publishers = (bookData.publishers as Array<{ name: string }> | undefined) || []
    const publishDate = bookData.publish_date as string | undefined
    const numberOfPages = bookData.number_of_pages as number | undefined
    const subjects = (bookData.subjects as Array<{ name: string }> | undefined) || []
    const cover = bookData.cover as { large?: string; medium?: string; small?: string } | undefined

    res.json({
      success: true,
      data: {
        isbn,
        title: bookData.title as string,
        subtitle: bookData.subtitle as string | undefined,
        authors: authors.map((a) => a.name),
        publishers: publishers.map((p) => p.name),
        publishDate,
        pages: numberOfPages,
        subjects: subjects.map((s) => s.name),
        coverUrl: cover?.large || cover?.medium || cover?.small,
        url: bookData.url as string | undefined,
      },
    })
  } catch (err) {
    res.status(500).json({
      success: false,
      error: '调用OpenLibrary API失败',
    })
  }
})

router.get('/:id', (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)

  if (isNaN(id)) {
    res.status(400).json({
      success: false,
      error: '无效的图书ID',
    })
    return
  }

  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as BookRow | undefined

  if (!book) {
    res.status(404).json({
      success: false,
      error: '图书不存在',
    })
    return
  }

  const copies = db
    .prepare('SELECT * FROM copies WHERE book_id = ? ORDER BY id')
    .all(id) as CopyRow[]

  const totalCopies = copies.length
  const availableCopies = copies.filter((c) => c.status === 'available').length

  const result = {
    id: book.id,
    isbn: book.isbn,
    title: book.title,
    author: book.author,
    publisher: book.publisher,
    publishDate: book.publish_date,
    pages: book.pages,
    category: book.category,
    description: book.description,
    coverUrl: book.cover_url,
    borrowCount: book.borrow_count,
    totalCopies,
    availableCopies,
    createdAt: book.created_at,
    copies: copies.map((c) => ({
      id: c.id,
      bookId: c.book_id,
      barcode: c.barcode,
      location: c.location,
      status: c.status,
      createdAt: c.created_at,
    })),
  }

  res.json({
    success: true,
    data: result,
  })
})

router.post('/', requireLibrarian, (req: Request, res: Response): void => {
  const {
    isbn,
    title,
    author,
    publisher,
    publishDate,
    pages,
    category,
    description,
    coverUrl,
  } = req.body

  if (!title || !author) {
    res.status(400).json({
      success: false,
      error: '书名和作者不能为空',
    })
    return
  }

  const result = db
    .prepare(
      `INSERT INTO books (isbn, title, author, publisher, publish_date, pages, category, description, cover_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      isbn || null,
      title,
      author,
      publisher || null,
      publishDate || null,
      pages || null,
      category || null,
      description || null,
      coverUrl || null
    )

  const book = db
    .prepare('SELECT * FROM books WHERE id = ?')
    .get(result.lastInsertRowid) as BookRow

  res.status(201).json({
    success: true,
    data: {
      id: book.id,
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publishDate: book.publish_date,
      pages: book.pages,
      category: book.category,
      description: book.description,
      coverUrl: book.cover_url,
      borrowCount: book.borrow_count,
      createdAt: book.created_at,
    },
  })
})

router.put('/:id', requireLibrarian, (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)

  if (isNaN(id)) {
    res.status(400).json({
      success: false,
      error: '无效的图书ID',
    })
    return
  }

  const existing = db.prepare('SELECT id FROM books WHERE id = ?').get(id) as
    | { id: number }
    | undefined

  if (!existing) {
    res.status(404).json({
      success: false,
      error: '图书不存在',
    })
    return
  }

  const {
    isbn,
    title,
    author,
    publisher,
    publishDate,
    pages,
    category,
    description,
    coverUrl,
  } = req.body

  db.prepare(
    `UPDATE books
     SET isbn = ?, title = ?, author = ?, publisher = ?, publish_date = ?, pages = ?, category = ?, description = ?, cover_url = ?
     WHERE id = ?`
  ).run(
    isbn || null,
    title,
    author,
    publisher || null,
    publishDate || null,
    pages || null,
    category || null,
    description || null,
    coverUrl || null,
    id
  )

  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as BookRow

  res.json({
    success: true,
    data: {
      id: book.id,
      isbn: book.isbn,
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publishDate: book.publish_date,
      pages: book.pages,
      category: book.category,
      description: book.description,
      coverUrl: book.cover_url,
      borrowCount: book.borrow_count,
      createdAt: book.created_at,
    },
  })
})

router.delete('/:id', requireLibrarian, (req: Request, res: Response): void => {
  const id = parseInt(req.params.id, 10)

  if (isNaN(id)) {
    res.status(400).json({
      success: false,
      error: '无效的图书ID',
    })
    return
  }

  const existing = db.prepare('SELECT id FROM books WHERE id = ?').get(id) as
    | { id: number }
    | undefined

  if (!existing) {
    res.status(404).json({
      success: false,
      error: '图书不存在',
    })
    return
  }

  db.prepare('DELETE FROM books WHERE id = ?').run(id)

  res.json({
    success: true,
    message: '删除成功',
  })
})

export default router
