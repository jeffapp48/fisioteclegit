import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const createSchema = z.object({
  groupName: z.string().min(2).max(120).optional(),
  name: z.string().min(2).max(160),
  planKind: z.enum(['recurring', 'package', 'single']).optional(),
  frequencyPerWeek: z.number().int().min(1).max(7).optional(),
  billingPeriod: z.enum(['mensal', 'trimestral', 'semestral', 'anual']).optional(),
  sessionsCount: z.number().int().min(1).max(500).optional(),
  defaultDurationMinutes: z.number().int().min(5).max(600).optional(),
  basePriceCents: z.number().int().min(0).max(100_000_000).optional(),
})

const patchSchema = z.object({
  groupName: z.string().min(2).max(120).nullable().optional(),
  name: z.string().min(2).max(160).optional(),
  planKind: z.enum(['recurring', 'package', 'single']).nullable().optional(),
  frequencyPerWeek: z.number().int().min(1).max(7).nullable().optional(),
  billingPeriod: z.enum(['mensal', 'trimestral', 'semestral', 'anual']).nullable().optional(),
  sessionsCount: z.number().int().min(1).max(500).nullable().optional(),
  defaultDurationMinutes: z.number().int().min(5).max(600).nullable().optional(),
  basePriceCents: z.number().int().min(0).max(100_000_000).nullable().optional(),
  isActive: z.boolean().optional(),
})

router.use(requireAuth)

router.get('/', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{
    id: string
    name: string
    group_name: string | null
    plan_kind: string | null
    frequency_per_week: number | null
    billing_period: string | null
    sessions_count: number | null
    default_duration_minutes: number | null
    base_price_cents: number | null
    is_active: number
    created_at: string
  }>(
    `SELECT id, name, group_name, plan_kind, frequency_per_week, billing_period, sessions_count,
            default_duration_minutes, base_price_cents, is_active, created_at
     FROM services
     WHERE tenant_id = ?
     ORDER BY created_at DESC;`,
    [tenantId],
  )

  res.status(200).json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      groupName: r.group_name ?? undefined,
      name: r.name,
      planKind: (r.plan_kind as any) ?? undefined,
      frequencyPerWeek: r.frequency_per_week ?? undefined,
      billingPeriod: (r.billing_period as any) ?? undefined,
      sessionsCount: r.sessions_count ?? undefined,
      defaultDurationMinutes: r.default_duration_minutes ?? undefined,
      basePriceCents: r.base_price_cents ?? undefined,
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
    `INSERT INTO services (id, tenant_id, group_name, name, plan_kind, frequency_per_week, billing_period, sessions_count,
                          default_duration_minutes, base_price_cents, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      tenantId,
      parsed.data.groupName ?? null,
      parsed.data.name,
      parsed.data.planKind ?? null,
      parsed.data.frequencyPerWeek ?? null,
      parsed.data.billingPeriod ?? null,
      parsed.data.sessionsCount ?? null,
      parsed.data.defaultDurationMinutes ?? null,
      parsed.data.basePriceCents ?? null,
      1,
      createdAt,
    ],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'service.created',
    entityType: 'service',
    entityId: id,
    metadata: { name: parsed.data.name },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      groupName: parsed.data.groupName,
      name: parsed.data.name,
      planKind: parsed.data.planKind,
      frequencyPerWeek: parsed.data.frequencyPerWeek,
      billingPeriod: parsed.data.billingPeriod,
      sessionsCount: parsed.data.sessionsCount,
      defaultDurationMinutes: parsed.data.defaultDurationMinutes,
      basePriceCents: parsed.data.basePriceCents,
      isActive: true,
      createdAt,
    },
  })
})

router.patch('/:serviceId', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const serviceId = req.params.serviceId

  const updates: string[] = []
  const params: unknown[] = []

  if (typeof parsed.data.name === 'string') {
    updates.push('name = ?')
    params.push(parsed.data.name)
  }
  if (parsed.data.groupName !== undefined) {
    updates.push('group_name = ?')
    params.push(parsed.data.groupName)
  }
  if (parsed.data.planKind !== undefined) {
    updates.push('plan_kind = ?')
    params.push(parsed.data.planKind)
  }
  if (parsed.data.frequencyPerWeek !== undefined) {
    updates.push('frequency_per_week = ?')
    params.push(parsed.data.frequencyPerWeek)
  }
  if (parsed.data.billingPeriod !== undefined) {
    updates.push('billing_period = ?')
    params.push(parsed.data.billingPeriod)
  }
  if (parsed.data.sessionsCount !== undefined) {
    updates.push('sessions_count = ?')
    params.push(parsed.data.sessionsCount)
  }
  if (parsed.data.defaultDurationMinutes !== undefined) {
    updates.push('default_duration_minutes = ?')
    params.push(parsed.data.defaultDurationMinutes)
  }
  if (parsed.data.basePriceCents !== undefined) {
    updates.push('base_price_cents = ?')
    params.push(parsed.data.basePriceCents)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(serviceId, tenantId)
  await dbRun(`UPDATE services SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'service.updated',
    entityType: 'service',
    entityId: serviceId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

router.delete('/:serviceId', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const serviceId = req.params.serviceId

  const used = await dbQuery<{ c: number }>(
    'SELECT COUNT(1) as c FROM appointments WHERE tenant_id = ? AND service_id = ?;',
    [tenantId, serviceId],
  )
  const count = Number(used[0]?.c ?? 0)

  if (count > 0) {
    await dbRun('UPDATE services SET is_active = 0 WHERE id = ? AND tenant_id = ?;', [serviceId, tenantId])
    await auditEvent({
      id: crypto.randomUUID(),
      tenantId,
      actorUserId,
      action: 'service.deactivated',
      entityType: 'service',
      entityId: serviceId,
      metadata: { reason: 'has_appointments' },
    })
    res.status(200).json({ success: true, data: { deleted: false, deactivated: true } })
    return
  }

  await dbRun('DELETE FROM services WHERE id = ? AND tenant_id = ?;', [serviceId, tenantId])
  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'service.deleted',
    entityType: 'service',
    entityId: serviceId,
  })
  res.status(200).json({ success: true, data: { deleted: true } })
})

export default router
