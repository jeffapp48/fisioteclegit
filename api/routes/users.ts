import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { hashPassword } from '../lib/password.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import type { Role } from '../lib/authTypes.js'

const router = Router()

const createUserSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  role: z.enum(['admin', 'gestor', 'recepcao', 'profissional']).default('profissional'),
})

const patchUserSchema = z.object({
  role: z.enum(['admin', 'gestor', 'recepcao', 'profissional']).optional(),
  isActive: z.boolean().optional(),
})

router.use(requireAuth)

router.get('/', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{ id: string; email: string; role: Role; is_active: number; created_at: string }>(
    'SELECT id, email, role, is_active, created_at FROM users WHERE tenant_id = ? ORDER BY created_at DESC;',
    [tenantId],
  )
  res.status(200).json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      email: r.email,
      role: r.role,
      isActive: r.is_active === 1,
      createdAt: r.created_at,
    })),
  })
})

router.post('/', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const parsed = createUserSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const { email, password, role } = parsed.data
  const userId = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const passwordHash = await hashPassword(password)
  try {
    await dbRun(
      'INSERT INTO users (id, tenant_id, email, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);',
      [userId, tenantId, email.toLowerCase(), passwordHash, role, 1, createdAt],
    )
  } catch {
    res.status(409).json({ success: false, error: { message: 'Email already exists' } })
    return
  }
  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'user.created',
    entityType: 'user',
    entityId: userId,
    metadata: { email: email.toLowerCase(), role },
  })
  res.status(201).json({ success: true, data: { id: userId, email: email.toLowerCase(), role, isActive: true, createdAt } })
})

router.patch('/:userId', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchUserSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const userId = req.params.userId
  const updates: string[] = []
  const params: unknown[] = []

  if (parsed.data.role) {
    updates.push('role = ?')
    params.push(parsed.data.role)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(userId, tenantId)
  await dbRun(`UPDATE users SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'user.updated',
    entityType: 'user',
    entityId: userId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router

