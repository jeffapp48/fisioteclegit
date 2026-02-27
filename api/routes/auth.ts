/**
 * This is a user authentication API route demo.
 * Handle user registration, login, token management, etc.
 */
import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import crypto from 'crypto'
import { dbQuery, dbRun, dbScalarNumber, auditEvent } from '../lib/db.js'
import { hashPassword, verifyPassword } from '../lib/password.js'
import { signAccessToken } from '../lib/jwt.js'
import { requireAuth } from '../middleware/auth.js'
import type { Role } from '../lib/authTypes.js'

const router = Router()

const setupSchema = z.object({
  tenantName: z.string().min(2).max(120),
  adminEmail: z.string().email().max(200),
  adminPassword: z.string().min(8).max(200),
})

const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(1).max(200),
})

router.get('/bootstrap', async (_req: Request, res: Response): Promise<void> => {
  const count = await dbScalarNumber('SELECT COUNT(1) as value FROM tenants;')
  res.status(200).json({ success: true, data: { hasTenant: count > 0 } })
})

router.post('/setup', async (req: Request, res: Response): Promise<void> => {
  const parsed = setupSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const { tenantName, adminEmail, adminPassword } = parsed.data

  const tenantId = crypto.randomUUID()
  const userId = crypto.randomUUID()
  const passwordHash = await hashPassword(adminPassword)
  const createdAt = new Date().toISOString()

  await dbRun('INSERT INTO tenants (id, name, created_at) VALUES (?, ?, ?);', [tenantId, tenantName, createdAt])
  await dbRun(
    'INSERT INTO users (id, tenant_id, email, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
    [userId, tenantId, adminEmail.toLowerCase(), passwordHash, 'admin' satisfies Role, 1, createdAt],
  )
  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId: userId,
    action: 'tenant.created',
    entityType: 'tenant',
    entityId: tenantId,
    metadata: { name: tenantName },
  })
  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId: userId,
    action: 'user.created',
    entityType: 'user',
    entityId: userId,
    metadata: { email: adminEmail.toLowerCase(), role: 'admin' },
  })

  const token = signAccessToken({ userId, tenantId, email: adminEmail.toLowerCase(), role: 'admin' })
  res.status(201).json({
    success: true,
    data: {
      token,
      user: { id: userId, tenantId, email: adminEmail.toLowerCase(), role: 'admin' },
      tenant: { id: tenantId, name: tenantName },
    },
  })
})

/**
 * User Login
 * POST /api/auth/login
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const { email, password } = parsed.data
  const rows = await dbQuery<{
    id: string
    tenant_id: string
    email: string
    password_hash: string
    role: Role
    is_active: number
  }>('SELECT id, tenant_id, email, password_hash, role, is_active FROM users WHERE email = ? LIMIT 1;', [
    email.toLowerCase(),
  ])
  const user = rows[0]
  if (!user || user.is_active !== 1) {
    res.status(401).json({ success: false, error: { message: 'Invalid credentials' } })
    return
  }
  const ok = await verifyPassword(password, user.password_hash)
  if (!ok) {
    res.status(401).json({ success: false, error: { message: 'Invalid credentials' } })
    return
  }

  const tenantRows = await dbQuery<{ id: string; name: string }>('SELECT id, name FROM tenants WHERE id = ? LIMIT 1;', [
    user.tenant_id,
  ])
  const tenant = tenantRows[0]

  const token = signAccessToken({
    userId: user.id,
    tenantId: user.tenant_id,
    email: user.email,
    role: user.role,
  })
  res.status(200).json({
    success: true,
    data: {
      token,
      user: { id: user.id, tenantId: user.tenant_id, email: user.email, role: user.role },
      tenant: tenant ? { id: tenant.id, name: tenant.name } : null,
    },
  })
})

/**
 * User Logout
 * POST /api/auth/logout
 */
router.post('/logout', async (_req: Request, res: Response): Promise<void> => {
  res.status(200).json({ success: true })
})

router.get('/me', requireAuth, async (req: Request, res: Response): Promise<void> => {
  const auth = req.auth!
  const rows = await dbQuery<{ id: string; tenant_id: string; email: string; role: Role; is_active: number }>(
    'SELECT id, tenant_id, email, role, is_active FROM users WHERE id = ? LIMIT 1;',
    [auth.userId],
  )
  const user = rows[0]
  if (!user || user.is_active !== 1) {
    res.status(401).json({ success: false, error: { message: 'Unauthorized' } })
    return
  }
  res.status(200).json({
    success: true,
    data: { id: user.id, tenantId: user.tenant_id, email: user.email, role: user.role },
  })
})

export default router
