import type { NextFunction, Request, Response } from 'express'
import { verifyAccessToken } from '../lib/jwt.js'
import type { Role } from '../lib/authTypes.js'

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined
  if (!token) {
    res.status(401).json({ success: false, error: { message: 'Unauthorized' } })
    return
  }
  try {
    req.auth = verifyAccessToken(token)
    next()
  } catch {
    res.status(401).json({ success: false, error: { message: 'Unauthorized' } })
  }
}

export function requireRole(roles: Role | Role[]) {
  const set = new Set(Array.isArray(roles) ? roles : [roles])
  return (req: Request, res: Response, next: NextFunction): void => {
    const role = req.auth?.role
    if (!role || !set.has(role)) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    next()
  }
}

