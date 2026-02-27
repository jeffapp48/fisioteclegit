import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const createSchema = z.object({
  fullName: z.string().min(2).max(200),
  cpf: z.string().min(11).max(14).optional(),
  professionalRegistry: z.string().min(2).max(60).optional(),
  phone: z.string().min(6).max(30).optional(),
  whatsapp: z.string().min(6).max(30).optional(),
  email: z.string().email().max(200).optional(),
  specialties: z.array(z.string().min(2).max(80)).max(30).optional(),
})

const patchSchema = z.object({
  fullName: z.string().min(2).max(200).optional(),
  cpf: z.string().min(11).max(14).nullable().optional(),
  professionalRegistry: z.string().min(2).max(60).nullable().optional(),
  phone: z.string().min(6).max(30).nullable().optional(),
  whatsapp: z.string().min(6).max(30).nullable().optional(),
  email: z.string().email().max(200).nullable().optional(),
  specialties: z.array(z.string().min(2).max(80)).max(30).nullable().optional(),
  isActive: z.boolean().optional(),
})

router.use(requireAuth)

router.get('/', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{
    id: string
    full_name: string
    cpf: string | null
    professional_registry: string | null
    phone: string | null
    whatsapp: string | null
    email: string | null
    specialties_json: string | null
    is_active: number
    created_at: string
  }>(
    `SELECT id, full_name, cpf, professional_registry, phone, whatsapp, email, specialties_json, is_active, created_at
     FROM professionals
     WHERE tenant_id = ?
     ORDER BY created_at DESC;`,
    [tenantId],
  )

  res.status(200).json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      cpf: r.cpf ?? undefined,
      professionalRegistry: r.professional_registry ?? undefined,
      phone: r.phone ?? undefined,
      whatsapp: r.whatsapp ?? undefined,
      email: r.email ?? undefined,
      specialties: r.specialties_json ? (JSON.parse(r.specialties_json) as string[]) : [],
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
  const specialtiesJson = parsed.data.specialties ? JSON.stringify(parsed.data.specialties) : null

  await dbRun(
    `INSERT INTO professionals (id, tenant_id, full_name, cpf, professional_registry, phone, whatsapp, email, specialties_json, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      tenantId,
      parsed.data.fullName,
      parsed.data.cpf ?? null,
      parsed.data.professionalRegistry ?? null,
      parsed.data.phone ?? null,
      parsed.data.whatsapp ?? null,
      parsed.data.email?.toLowerCase() ?? null,
      specialtiesJson,
      1,
      createdAt,
    ],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'professional.created',
    entityType: 'professional',
    entityId: id,
    metadata: { fullName: parsed.data.fullName },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      fullName: parsed.data.fullName,
      cpf: parsed.data.cpf,
      professionalRegistry: parsed.data.professionalRegistry,
      phone: parsed.data.phone,
      whatsapp: parsed.data.whatsapp,
      email: parsed.data.email?.toLowerCase(),
      specialties: parsed.data.specialties ?? [],
      isActive: true,
      createdAt,
    },
  })
})

router.patch('/:professionalId', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const professionalId = req.params.professionalId

  const updates: string[] = []
  const params: unknown[] = []

  if (typeof parsed.data.fullName === 'string') {
    updates.push('full_name = ?')
    params.push(parsed.data.fullName)
  }
  if (parsed.data.cpf !== undefined) {
    updates.push('cpf = ?')
    params.push(parsed.data.cpf)
  }
  if (parsed.data.professionalRegistry !== undefined) {
    updates.push('professional_registry = ?')
    params.push(parsed.data.professionalRegistry)
  }
  if (parsed.data.phone !== undefined) {
    updates.push('phone = ?')
    params.push(parsed.data.phone)
  }
  if (parsed.data.whatsapp !== undefined) {
    updates.push('whatsapp = ?')
    params.push(parsed.data.whatsapp)
  }
  if (parsed.data.email !== undefined) {
    updates.push('email = ?')
    params.push(parsed.data.email ? parsed.data.email.toLowerCase() : null)
  }
  if (parsed.data.specialties !== undefined) {
    updates.push('specialties_json = ?')
    params.push(parsed.data.specialties ? JSON.stringify(parsed.data.specialties) : null)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(professionalId, tenantId)
  await dbRun(`UPDATE professionals SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'professional.updated',
    entityType: 'professional',
    entityId: professionalId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router

