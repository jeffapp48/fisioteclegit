import jwt from 'jsonwebtoken'
import { getEnv } from './env.js'
import type { AuthUser } from './authTypes.js'

type JwtClaims = {
  sub: string
  tenantId: string
  email: string
  role: AuthUser['role']
}

function getJwtSecret(): string {
  const fromEnv = getEnv('JWT_SECRET')
  if (fromEnv) return fromEnv
  if (process.env.NODE_ENV === 'development') return 'dev-secret-change-me'
  throw new Error('JWT_SECRET is required')
}

export function signAccessToken(user: AuthUser): string {
  const secret = getJwtSecret()
  const claims: JwtClaims = {
    sub: user.userId,
    tenantId: user.tenantId,
    email: user.email,
    role: user.role,
  }
  return jwt.sign(claims, secret, { expiresIn: '7d' })
}

export function verifyAccessToken(token: string): AuthUser {
  const secret = getJwtSecret()
  const decoded = jwt.verify(token, secret) as JwtClaims
  return {
    userId: decoded.sub,
    tenantId: decoded.tenantId,
    email: decoded.email,
    role: decoded.role,
  }
}

