import { Router, type Request, type Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from '../db/database.js'
import { authMiddleware, type JwtPayload } from '../middleware/auth.js'

const router = Router()
const JWT_SECRET = 'library-secret-key'
const JWT_EXPIRES_IN = '24h'

interface UserRow {
  id: number
  username: string
  password_hash: string
  name: string
  role: 'librarian' | 'reader'
  email: string | null
  phone: string | null
  created_at: string
}

function formatUser(row: UserRow): JwtPayload & {
  name: string
  email: string | null
  phone: string | null
  createdAt: string
} {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    email: row.email,
    phone: row.phone,
    createdAt: row.created_at,
  }
}

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const { username, password } = req.body

  if (!username || !password) {
    res.status(400).json({
      success: false,
      error: '用户名和密码不能为空',
    })
    return
  }

  const user = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(username) as UserRow | undefined

  if (!user) {
    res.status(401).json({
      success: false,
      error: '用户名或密码错误',
    })
    return
  }

  const isValid = bcrypt.compareSync(password, user.password_hash)
  if (!isValid) {
    res.status(401).json({
      success: false,
      error: '用户名或密码错误',
    })
    return
  }

  const payload: JwtPayload = {
    id: user.id,
    username: user.username,
    role: user.role,
  }

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })

  res.json({
    success: true,
    data: {
      token,
      user: formatUser(user),
    },
  })
})

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  const { username, password, name, email, phone } = req.body

  if (!username || !password || !name) {
    res.status(400).json({
      success: false,
      error: '用户名、密码和姓名不能为空',
    })
    return
  }

  if (password.length < 6) {
    res.status(400).json({
      success: false,
      error: '密码长度不能少于6位',
    })
    return
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(username) as { id: number } | undefined

  if (existing) {
    res.status(400).json({
      success: false,
      error: '用户名已存在',
    })
    return
  }

  const passwordHash = bcrypt.hashSync(password, 10)

  const result = db
    .prepare(
      'INSERT INTO users (username, password_hash, name, role, email, phone) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(username, passwordHash, name, 'reader', email || null, phone || null)

  const user = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(result.lastInsertRowid) as UserRow

  const payload: JwtPayload = {
    id: user.id,
    username: user.username,
    role: user.role,
  }

  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })

  res.status(201).json({
    success: true,
    data: {
      token,
      user: formatUser(user),
    },
  })
})

router.get('/me', authMiddleware(), (req: Request, res: Response): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: '未登录',
    })
    return
  }

  const user = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(req.user.id) as UserRow | undefined

  if (!user) {
    res.status(404).json({
      success: false,
      error: '用户不存在',
    })
    return
  }

  res.json({
    success: true,
    data: formatUser(user),
  })
})

export default router
