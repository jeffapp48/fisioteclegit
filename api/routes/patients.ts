import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent, dbScalarNumber } from '../lib/db.js'
import { parseIsoToISOString } from '../lib/iso.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const listSchema = z.object({
  q: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
  onlyActive: z.coerce.boolean().optional(),
})

const createSchema = z.object({
  fullName: z.string().min(2).max(200),
  birthDate: z.string().max(30).optional(),
  cpf: z.string().min(11).max(14).optional(),
  cep: z.string().min(8).max(10).optional(),
  addressLine: z.string().min(2).max(200).optional(),
  addressNumber: z.string().min(1).max(40).optional(),
  addressComplement: z.string().min(1).max(80).optional(),
  neighborhood: z.string().min(2).max(120).optional(),
  city: z.string().min(2).max(120).optional(),
  state: z.string().min(2).max(60).optional(),
  email: z.string().email().max(200).optional(),
  phone: z.string().min(6).max(30).optional(),
  whatsapp: z.string().min(6).max(30).optional(),
  preferredPaymentMethod: z.string().min(2).max(80).optional(),
  notes: z.string().max(5000).optional(),
})

const patchSchema = z.object({
  fullName: z.string().min(2).max(200).optional(),
  birthDate: z.string().max(30).nullable().optional(),
  cpf: z.string().min(11).max(14).nullable().optional(),
  cep: z.string().min(8).max(10).nullable().optional(),
  addressLine: z.string().min(2).max(200).nullable().optional(),
  addressNumber: z.string().min(1).max(40).nullable().optional(),
  addressComplement: z.string().min(1).max(80).nullable().optional(),
  neighborhood: z.string().min(2).max(120).nullable().optional(),
  city: z.string().min(2).max(120).nullable().optional(),
  state: z.string().min(2).max(60).nullable().optional(),
  email: z.string().email().max(200).nullable().optional(),
  phone: z.string().min(6).max(30).nullable().optional(),
  whatsapp: z.string().min(6).max(30).nullable().optional(),
  preferredPaymentMethod: z.string().min(2).max(80).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  isActive: z.boolean().optional(),
})

router.use(requireAuth)

async function getProfessionalIdByEmail(tenantId: string, email: string): Promise<string | null> {
  const rows = await dbQuery<{ id: string }>(
    'SELECT id FROM professionals WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1;',
    [tenantId, email.toLowerCase()],
  )
  return rows[0]?.id ?? null
}

router.get('/', async (req: Request, res: Response): Promise<void> => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const q = parsed.data.q?.trim() || ''
  const limit = parsed.data.limit ?? 50
  const offset = parsed.data.offset ?? 0
  const onlyActive = parsed.data.onlyActive ?? false

  const where: string[] = ['tenant_id = ?']
  const params: unknown[] = [tenantId]

  if (onlyActive) {
    where.push('is_active = 1')
  }

  if (q) {
    where.push('(LOWER(full_name) LIKE ? OR cpf LIKE ? OR phone LIKE ? OR whatsapp LIKE ?)')
    const qLike = `%${q.toLowerCase()}%`
    params.push(qLike, `%${q}%`, `%${q}%`, `%${q}%`)
  }

  const total = await dbScalarNumber(`SELECT COUNT(1) as value FROM patients WHERE ${where.join(' AND ')};`, params)
  params.push(limit, offset)

  const rows = await dbQuery<{
    id: string
    full_name: string
    birth_date: string | null
    cpf: string | null
    cep: string | null
    address_line: string | null
    address_number: string | null
    address_complement: string | null
    neighborhood: string | null
    city: string | null
    state: string | null
    email: string | null
    phone: string | null
    whatsapp: string | null
    preferred_payment_method: string | null
    notes: string | null
    is_active: number
    created_at: string
  }>(
    `SELECT id, full_name, birth_date, cpf, cep, address_line, address_number, address_complement, neighborhood, city, state,
            email, phone, whatsapp, preferred_payment_method, notes, is_active, created_at
     FROM patients
     WHERE ${where.join(' AND ')}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?;`,
    params,
  )

  res.status(200).json({
    success: true,
    data: {
      total,
      limit,
      offset,
      items: rows.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        birthDate: r.birth_date ?? undefined,
        cpf: r.cpf ?? undefined,
        cep: r.cep ?? undefined,
        addressLine: r.address_line ?? undefined,
        addressNumber: r.address_number ?? undefined,
        addressComplement: r.address_complement ?? undefined,
        neighborhood: r.neighborhood ?? undefined,
        city: r.city ?? undefined,
        state: r.state ?? undefined,
        email: r.email ?? undefined,
        phone: r.phone ?? undefined,
        whatsapp: r.whatsapp ?? undefined,
        preferredPaymentMethod: r.preferred_payment_method ?? undefined,
        notes: r.notes ?? undefined,
        isActive: r.is_active === 1,
        createdAt: r.created_at,
      })),
    },
  })
})

router.get('/:patientId', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const patientId = req.params.patientId
  const rows = await dbQuery<{
    id: string
    full_name: string
    birth_date: string | null
    cpf: string | null
    cep: string | null
    address_line: string | null
    address_number: string | null
    address_complement: string | null
    neighborhood: string | null
    city: string | null
    state: string | null
    email: string | null
    phone: string | null
    whatsapp: string | null
    preferred_payment_method: string | null
    notes: string | null
    is_active: number
    created_at: string
  }>(
    `SELECT id, full_name, birth_date, cpf, cep, address_line, address_number, address_complement, neighborhood, city, state,
            email, phone, whatsapp, preferred_payment_method, notes, is_active, created_at
     FROM patients
     WHERE id = ? AND tenant_id = ?
     LIMIT 1;`,
    [patientId, tenantId],
  )
  const p = rows[0]
  if (!p) {
    res.status(404).json({ success: false, error: { message: 'Paciente não encontrado' } })
    return
  }
  res.status(200).json({
    success: true,
    data: {
      id: p.id,
      fullName: p.full_name,
      birthDate: p.birth_date ?? undefined,
      cpf: p.cpf ?? undefined,
      cep: p.cep ?? undefined,
      addressLine: p.address_line ?? undefined,
      addressNumber: p.address_number ?? undefined,
      addressComplement: p.address_complement ?? undefined,
      neighborhood: p.neighborhood ?? undefined,
      city: p.city ?? undefined,
      state: p.state ?? undefined,
      email: p.email ?? undefined,
      phone: p.phone ?? undefined,
      whatsapp: p.whatsapp ?? undefined,
      preferredPaymentMethod: p.preferred_payment_method ?? undefined,
      notes: p.notes ?? undefined,
      isActive: p.is_active === 1,
      createdAt: p.created_at,
    },
  })
})

router.get('/:patientId/appointments', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const patientId = req.params.patientId

  const startRaw = typeof req.query.start === 'string' ? req.query.start : null
  const endRaw = typeof req.query.end === 'string' ? req.query.end : null
  let start: string | null = null
  let end: string | null = null
  try {
    start = startRaw ? parseIsoToISOString(startRaw) : null
    end = endRaw ? parseIsoToISOString(endRaw) : null
  } catch {
    res.status(400).json({ success: false, error: { message: 'Invalid date range' } })
    return
  }

  const where: string[] = ['a.tenant_id = ?', 'a.patient_id = ?']
  const params: unknown[] = [tenantId, patientId]

  const limit = typeof req.query.limit === 'string' ? Math.min(Math.max(Number(req.query.limit), 1), 200) : 200
  const offset = typeof req.query.offset === 'string' ? Math.min(Math.max(Number(req.query.offset), 0), 50_000) : 0

  if (start) {
    where.push('a.start_at >= ?')
    params.push(start)
  }
  if (end) {
    where.push('a.start_at < ?')
    params.push(end)
  }

  if (role === 'profissional') {
    const pr = await getProfessionalIdByEmail(tenantId, req.auth!.email)
    if (!pr) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    where.push('a.professional_id = ?')
    params.push(pr)
  }

  const total = await dbScalarNumber(
    `SELECT COUNT(1) as value
     FROM appointments a
     WHERE ${where.join(' AND ')};`,
    params,
  )

  const rows = await dbQuery<{
    id: string
    patient_id: string
    professional_id: string
    service_id: string
    room_id: string | null
    start_at: string
    end_at: string
    status: string
    price_cents: number | null
    notes: string | null
    created_at: string
    professional_name: string
    service_name: string
    room_name: string | null
  }>(
    `SELECT a.id, a.patient_id, a.professional_id, a.service_id, a.room_id, a.start_at, a.end_at, a.status, a.price_cents, a.notes, a.created_at,
            pr.full_name as professional_name,
            s.name as service_name,
            r.name as room_name
     FROM appointments a
     JOIN professionals pr ON pr.id = a.professional_id AND pr.tenant_id = a.tenant_id
     JOIN services s ON s.id = a.service_id AND s.tenant_id = a.tenant_id
     LEFT JOIN rooms r ON r.id = a.room_id AND r.tenant_id = a.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.start_at DESC
     LIMIT ? OFFSET ?;`,
    [...params, limit, offset],
  )

  res.status(200).json({
    success: true,
    data: {
      total,
      limit,
      offset,
      items: rows.map((a) => ({
        id: a.id,
        patientId: a.patient_id,
        professionalId: a.professional_id,
        serviceId: a.service_id,
        roomId: a.room_id ?? undefined,
        startAt: a.start_at,
        endAt: a.end_at,
        status: a.status,
        priceCents: a.price_cents ?? undefined,
        notes: a.notes ?? undefined,
        createdAt: a.created_at,
        professionalName: a.professional_name,
        serviceName: a.service_name,
        roomName: a.room_name ?? undefined,
      })),
    },
  })
})

router.post('/', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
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
    `INSERT INTO patients (
       id, tenant_id, full_name, birth_date, cpf, cep, address_line, address_number, address_complement, neighborhood, city, state,
       email, phone, whatsapp, preferred_payment_method, notes, is_active, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      tenantId,
      parsed.data.fullName,
      parsed.data.birthDate ?? null,
      parsed.data.cpf ?? null,
      parsed.data.cep ?? null,
      parsed.data.addressLine ?? null,
      parsed.data.addressNumber ?? null,
      parsed.data.addressComplement ?? null,
      parsed.data.neighborhood ?? null,
      parsed.data.city ?? null,
      parsed.data.state ?? null,
      parsed.data.email?.toLowerCase() ?? null,
      parsed.data.phone ?? null,
      parsed.data.whatsapp ?? null,
      parsed.data.preferredPaymentMethod ?? null,
      parsed.data.notes ?? null,
      1,
      createdAt,
    ],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'patient.created',
    entityType: 'patient',
    entityId: id,
    metadata: { fullName: parsed.data.fullName, cpf: parsed.data.cpf },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      fullName: parsed.data.fullName,
      birthDate: parsed.data.birthDate,
      cpf: parsed.data.cpf,
      cep: parsed.data.cep,
      addressLine: parsed.data.addressLine,
      addressNumber: parsed.data.addressNumber,
      addressComplement: parsed.data.addressComplement,
      neighborhood: parsed.data.neighborhood,
      city: parsed.data.city,
      state: parsed.data.state,
      email: parsed.data.email?.toLowerCase(),
      phone: parsed.data.phone,
      whatsapp: parsed.data.whatsapp,
      preferredPaymentMethod: parsed.data.preferredPaymentMethod,
      notes: parsed.data.notes,
      isActive: true,
      createdAt,
    },
  })
})

router.patch('/:patientId', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const patientId = req.params.patientId

  const updates: string[] = []
  const params: unknown[] = []

  if (typeof parsed.data.fullName === 'string') {
    updates.push('full_name = ?')
    params.push(parsed.data.fullName)
  }
  if (parsed.data.birthDate !== undefined) {
    updates.push('birth_date = ?')
    params.push(parsed.data.birthDate)
  }
  if (parsed.data.cpf !== undefined) {
    updates.push('cpf = ?')
    params.push(parsed.data.cpf)
  }
  if (parsed.data.cep !== undefined) {
    updates.push('cep = ?')
    params.push(parsed.data.cep)
  }
  if (parsed.data.addressLine !== undefined) {
    updates.push('address_line = ?')
    params.push(parsed.data.addressLine)
  }
  if (parsed.data.addressNumber !== undefined) {
    updates.push('address_number = ?')
    params.push(parsed.data.addressNumber)
  }
  if (parsed.data.addressComplement !== undefined) {
    updates.push('address_complement = ?')
    params.push(parsed.data.addressComplement)
  }
  if (parsed.data.neighborhood !== undefined) {
    updates.push('neighborhood = ?')
    params.push(parsed.data.neighborhood)
  }
  if (parsed.data.city !== undefined) {
    updates.push('city = ?')
    params.push(parsed.data.city)
  }
  if (parsed.data.state !== undefined) {
    updates.push('state = ?')
    params.push(parsed.data.state)
  }
  if (parsed.data.email !== undefined) {
    updates.push('email = ?')
    params.push(parsed.data.email ? parsed.data.email.toLowerCase() : null)
  }
  if (parsed.data.phone !== undefined) {
    updates.push('phone = ?')
    params.push(parsed.data.phone)
  }
  if (parsed.data.whatsapp !== undefined) {
    updates.push('whatsapp = ?')
    params.push(parsed.data.whatsapp)
  }
  if (parsed.data.preferredPaymentMethod !== undefined) {
    updates.push('preferred_payment_method = ?')
    params.push(parsed.data.preferredPaymentMethod)
  }
  if (parsed.data.notes !== undefined) {
    updates.push('notes = ?')
    params.push(parsed.data.notes)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(patientId, tenantId)
  await dbRun(`UPDATE patients SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'patient.updated',
    entityType: 'patient',
    entityId: patientId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router
