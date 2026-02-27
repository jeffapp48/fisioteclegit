import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const createSchema = z.object({
  name: z.string().min(2).max(120),
  capacityPerSlot: z.number().int().min(1).max(50).default(1),
})

const patchSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  capacityPerSlot: z.number().int().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
})

router.use(requireAuth)

router.get('/', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{
    id: string
    name: string
    capacity_per_slot: number
    is_active: number
    created_at: string
  }>(
    `SELECT id, name, capacity_per_slot, is_active, created_at
     FROM rooms
     WHERE tenant_id = ?
     ORDER BY created_at DESC;`,
    [tenantId],
  )

  res.status(200).json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      name: r.name,
      capacityPerSlot: r.capacity_per_slot,
      isActive: r.is_active === 1,
      createdAt: r.created_at,
    })),
  })
})

router.post('/', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()

  await dbRun(
    `INSERT INTO rooms (id, tenant_id, name, capacity_per_slot, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [id, tenantId, parsed.data.name, parsed.data.capacityPerSlot, 1, createdAt],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'room.created',
    entityType: 'room',
    entityId: id,
    metadata: { name: parsed.data.name, capacityPerSlot: parsed.data.capacityPerSlot },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      name: parsed.data.name,
      capacityPerSlot: parsed.data.capacityPerSlot,
      isActive: true,
      createdAt,
    },
  })
})

router.patch('/:roomId', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const roomId = req.params.roomId

  const updates: string[] = []
  const params: unknown[] = []

  if (typeof parsed.data.name === 'string') {
    updates.push('name = ?')
    params.push(parsed.data.name)
  }
  if (typeof parsed.data.capacityPerSlot === 'number') {
    updates.push('capacity_per_slot = ?')
    params.push(parsed.data.capacityPerSlot)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(roomId, tenantId)
  await dbRun(`UPDATE rooms SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'room.updated',
    entityType: 'room',
    entityId: roomId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router

