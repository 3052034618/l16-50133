import { type Request, type Response, type NextFunction } from 'express'
import jwt from 'jsonwebtoken'

const JWT_SECRET = 'library-secret-key'

export interface JwtPayload {
  id: number
  username: string
  role: 'librarian' | 'reader'
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

export function authMiddleware(requireRole?: 'librarian' | 'reader') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: '未提供认证令牌',
      })
      return
    }

    const token = authHeader.slice(7)

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload
      req.user = decoded

      if (requireRole && decoded.role !== requireRole) {
        res.status(403).json({
          success: false,
          error: '权限不足',
        })
        return
      }

      next()
    } catch (err) {
      res.status(401).json({
        success: false,
        error: '认证令牌无效或已过期',
      })
    }
  }
}

export const requireLibrarian = authMiddleware('librarian')
