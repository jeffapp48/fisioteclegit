import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { dbQuery, dbScalarNumber } from '../lib/db.js'
import { parseIsoToISOString } from '../lib/iso.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const listSchema = z.object({
  start: z.string().min(1).max(60),
  end: z.string().min(1).max(60),
  action: z.string().max(120).optional(),
  entityType: z.string().max(120).optional(),
  actorUserId: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
})

router.use(requireAuth)
router.use(requireRole(['admin', 'gestor']))

router.get('/events', async (req: Request, res: Response): Promise<void> => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  let start: string
  let end: string
  try {
    start = parseIsoToISOString(parsed.data.start)
    end = parseIsoToISOString(parsed.data.end)
  } catch {
    res.status(400).json({ success: false, error: { message: 'Invalid date range' } })
    return
  }
  const limit = parsed.data.limit ?? 100
  const offset = parsed.data.offset ?? 0

  const where: string[] = ['e.tenant_id = ?', 'e.created_at >= ?', 'e.created_at < ?']
  const params: unknown[] = [tenantId, start, end]
  if (parsed.data.action) {
    where.push('e.action = ?')
    params.push(parsed.data.action)
  }
  if (parsed.data.entityType) {
    where.push('e.entity_type = ?')
    params.push(parsed.data.entityType)
  }
  if (parsed.data.actorUserId) {
    where.push('e.actor_user_id = ?')
    params.push(parsed.data.actorUserId)
  }

  const total = await dbScalarNumber(`SELECT COUNT(1) as value FROM audit_events e WHERE ${where.join(' AND ')};`, params)
  const rows = await dbQuery<{
    id: string
    actor_user_id: string | null
    action: string
    entity_type: string
    entity_id: string
    created_at: string
    metadata_json: string | null
    actor_email: string | null
    actor_role: string | null
  }>(
    `SELECT e.id, e.actor_user_id, e.action, e.entity_type, e.entity_id, e.created_at, e.metadata_json,
            u.email as actor_email, u.role as actor_role
     FROM audit_events e
     LEFT JOIN users u ON u.id = e.actor_user_id AND u.tenant_id = e.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY e.created_at DESC
     LIMIT ? OFFSET ?;`,
    [...params, limit, offset],
  )

  res.status(200).json({
    success: true,
    data: {
      total,
      limit,
      offset,
      items: rows.map((r) => ({
        id: r.id,
        actorUserId: r.actor_user_id ?? undefined,
        actorEmail: r.actor_email ?? undefined,
        actorRole: r.actor_role ?? undefined,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        createdAt: r.created_at,
        metadata: r.metadata_json ? (JSON.parse(r.metadata_json) as unknown) : undefined,
      })),
    },
  })
})

export default router
