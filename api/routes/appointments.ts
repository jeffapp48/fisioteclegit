import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { parseIsoToISOString } from '../lib/iso.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import type { Role } from '../lib/authTypes.js'

const router = Router()

const listSchema = z.object({
  start: z.string().min(1).max(60),
  end: z.string().min(1).max(60),
  professionalId: z.string().max(80).optional(),
  roomId: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(2000).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
})

const createSchema = z.object({
  patientId: z.string().min(1).max(80),
  professionalId: z.string().min(1).max(80),
  serviceId: z.string().min(1).max(80),
  roomId: z.string().min(1).max(80).optional(),
  startAt: z.string().min(1).max(60),
  endAt: z.string().min(1).max(60).optional(),
  priceCents: z.number().int().min(0).max(100_000_000).optional(),
  notes: z.string().max(5000).optional(),
  cancelReason: z.string().max(2000).optional(),
})

const patchSchema = z.object({
  patientId: z.string().min(1).max(80).optional(),
  professionalId: z.string().min(1).max(80).optional(),
  serviceId: z.string().min(1).max(80).optional(),
  roomId: z.string().min(1).max(80).nullable().optional(),
  startAt: z.string().min(1).max(60).optional(),
  endAt: z.string().min(1).max(60).optional(),
  status: z.enum(['scheduled', 'confirmed', 'done', 'no_show', 'cancelled']).optional(),
  priceCents: z.number().int().min(0).max(100_000_000).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  cancelReason: z.string().max(2000).nullable().optional(),
})

function parseIsoMs(value: string): number {
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) throw new Error('Invalid date')
  return ms
}

function addMinutes(iso: string, minutes: number): string {
  const start = parseIsoMs(iso)
  return new Date(start + minutes * 60_000).toISOString()
}

async function getServiceDurationMinutes(tenantId: string, serviceId: string): Promise<number | null> {
  const rows = await dbQuery<{ default_duration_minutes: number | null }>(
    'SELECT default_duration_minutes FROM services WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [serviceId, tenantId],
  )
  const v = rows[0]?.default_duration_minutes
  return typeof v === 'number' ? v : v === null ? null : Number(v ?? NaN)
}

async function getCurrentProfessionalIdByEmail(tenantId: string, email: string): Promise<string | null> {
  const rows = await dbQuery<{ id: string }>(
    'SELECT id FROM professionals WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1;',
    [tenantId, email.toLowerCase()],
  )
  return rows[0]?.id ?? null
}

async function ensureNoProfessionalConflict(input: {
  tenantId: string
  professionalId: string
  startAt: string
  endAt: string
  ignoreAppointmentId?: string
}): Promise<void> {
  const where: string[] = [
    'tenant_id = ?',
    'professional_id = ?',
    'status != ?',
    'start_at < ?',
    'end_at > ?',
  ]
  const params: unknown[] = [input.tenantId, input.professionalId, 'cancelled', input.endAt, input.startAt]
  if (input.ignoreAppointmentId) {
    where.push('id != ?')
    params.push(input.ignoreAppointmentId)
  }
  const rows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c FROM appointments WHERE ${where.join(' AND ')};`,
    params,
  )
  const c = Number(rows[0]?.c ?? 0)
  if (c > 0) throw new Error('Conflito: profissional já possui atendimento no horário')
}

async function ensureRoomCapacity(input: {
  tenantId: string
  roomId: string
  startAt: string
  endAt: string
  ignoreAppointmentId?: string
}): Promise<void> {
  const roomRows = await dbQuery<{ capacity_per_slot: number; is_active: number }>(
    'SELECT capacity_per_slot, is_active FROM rooms WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [input.roomId, input.tenantId],
  )
  const room = roomRows[0]
  if (!room || room.is_active !== 1) throw new Error('Sala inválida')
  const capacity = Number(room.capacity_per_slot)
  if (!Number.isFinite(capacity) || capacity < 1) throw new Error('Sala inválida')

  const where: string[] = [
    'tenant_id = ?',
    'room_id = ?',
    'status != ?',
    'start_at < ?',
    'end_at > ?',
  ]
  const params: unknown[] = [input.tenantId, input.roomId, 'cancelled', input.endAt, input.startAt]
  if (input.ignoreAppointmentId) {
    where.push('id != ?')
    params.push(input.ignoreAppointmentId)
  }
  const rows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c FROM appointments WHERE ${where.join(' AND ')};`,
    params,
  )
  const used = Number(rows[0]?.c ?? 0)
  if (used >= capacity) throw new Error('Conflito: sala sem capacidade no horário')
}

router.use(requireAuth)

router.get('/', async (req: Request, res: Response): Promise<void> => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  let start: string
  let end: string
  try {
    start = parseIsoToISOString(parsed.data.start)
    end = parseIsoToISOString(parsed.data.end)
  } catch {
    res.status(400).json({ success: false, error: { message: 'Invalid date range' } })
    return
  }
  const limit = parsed.data.limit ?? 500
  const offset = parsed.data.offset ?? 0

  const where: string[] = ['a.tenant_id = ?', 'a.start_at >= ?', 'a.start_at < ?']
  const params: unknown[] = [tenantId, start, end]

  if (parsed.data.professionalId) {
    where.push('a.professional_id = ?')
    params.push(parsed.data.professionalId)
  }
  if (parsed.data.roomId) {
    where.push('a.room_id = ?')
    params.push(parsed.data.roomId)
  }

  if (role === 'profissional') {
    const professionalId = await getCurrentProfessionalIdByEmail(tenantId, req.auth!.email)
    if (professionalId) {
      where.push('a.professional_id = ?')
      params.push(professionalId)
    }
  }

  const totalRows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c
     FROM appointments a
     WHERE ${where.join(' AND ')};`,
    params,
  )
  const total = Number(totalRows[0]?.c ?? 0)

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
    cancel_reason: string | null
    created_at: string
    patient_name: string
    professional_name: string
    service_name: string
    room_name: string | null
  }>(
    `SELECT a.id, a.patient_id, a.professional_id, a.service_id, a.room_id, a.start_at, a.end_at, a.status, a.price_cents, a.notes, a.cancel_reason, a.created_at,
            p.full_name as patient_name,
            pr.full_name as professional_name,
            CASE
              WHEN s.group_name IS NOT NULL AND length(s.group_name) > 0 THEN s.group_name || ' — ' || s.name
              ELSE s.name
            END as service_name,
            r.name as room_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id AND p.tenant_id = a.tenant_id
     JOIN professionals pr ON pr.id = a.professional_id AND pr.tenant_id = a.tenant_id
     JOIN services s ON s.id = a.service_id AND s.tenant_id = a.tenant_id
     LEFT JOIN rooms r ON r.id = a.room_id AND r.tenant_id = a.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.start_at ASC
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
        patientId: r.patient_id,
        professionalId: r.professional_id,
        serviceId: r.service_id,
        roomId: r.room_id ?? undefined,
        startAt: r.start_at,
        endAt: r.end_at,
        status: r.status,
        priceCents: r.price_cents ?? undefined,
        notes: r.notes ?? undefined,
        cancelReason: r.cancel_reason ?? undefined,
        createdAt: r.created_at,
        patientName: r.patient_name,
        professionalName: r.professional_name,
        serviceName: r.service_name,
        roomName: r.room_name ?? undefined,
      })),
    },
  })
})

router.get('/:appointmentId', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const appointmentId = req.params.appointmentId

  if (role === 'profissional') {
    const pr = await getCurrentProfessionalIdByEmail(tenantId, req.auth!.email)
    if (!pr) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    const own = await dbQuery<{ id: string }>(
      'SELECT id FROM appointments WHERE id = ? AND tenant_id = ? AND professional_id = ? LIMIT 1;',
      [appointmentId, tenantId, pr],
    )
    if (!own[0]) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
  }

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
    cancel_reason: string | null
    created_at: string
    patient_name: string
    professional_name: string
    service_name: string
    room_name: string | null
  }>(
    `SELECT a.id, a.patient_id, a.professional_id, a.service_id, a.room_id, a.start_at, a.end_at, a.status, a.price_cents, a.notes, a.cancel_reason, a.created_at,
            p.full_name as patient_name,
            pr.full_name as professional_name,
            CASE
              WHEN s.group_name IS NOT NULL AND length(s.group_name) > 0 THEN s.group_name || ' — ' || s.name
              ELSE s.name
            END as service_name,
            r.name as room_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id AND p.tenant_id = a.tenant_id
     JOIN professionals pr ON pr.id = a.professional_id AND pr.tenant_id = a.tenant_id
     JOIN services s ON s.id = a.service_id AND s.tenant_id = a.tenant_id
     LEFT JOIN rooms r ON r.id = a.room_id AND r.tenant_id = a.tenant_id
     WHERE a.id = ? AND a.tenant_id = ?
     LIMIT 1;`,
    [appointmentId, tenantId],
  )
  const a = rows[0]
  if (!a) {
    res.status(404).json({ success: false, error: { message: 'Atendimento não encontrado' } })
    return
  }
  res.status(200).json({
    success: true,
    data: {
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
      cancelReason: a.cancel_reason ?? undefined,
      createdAt: a.created_at,
      patientName: a.patient_name,
      professionalName: a.professional_name,
      serviceName: a.service_name,
      roomName: a.room_name ?? undefined,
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

  const startMs = parseIsoMs(parsed.data.startAt)
  const startAt = new Date(startMs).toISOString()

  const duration = await getServiceDurationMinutes(tenantId, parsed.data.serviceId)
  const endAt = parsed.data.endAt
    ? new Date(parseIsoMs(parsed.data.endAt)).toISOString()
    : duration
      ? addMinutes(startAt, duration)
      : null
  if (!endAt) {
    res.status(400).json({ success: false, error: { message: 'endAt é obrigatório quando o serviço não tem duração padrão' } })
    return
  }
  if (parseIsoMs(endAt) <= parseIsoMs(startAt)) {
    res.status(400).json({ success: false, error: { message: 'endAt deve ser maior que startAt' } })
    return
  }

  await ensureNoProfessionalConflict({ tenantId, professionalId: parsed.data.professionalId, startAt, endAt })
  if (parsed.data.roomId) {
    await ensureRoomCapacity({ tenantId, roomId: parsed.data.roomId, startAt, endAt })
  }

  await dbRun(
    `INSERT INTO appointments (id, tenant_id, patient_id, professional_id, service_id, room_id, start_at, end_at, status, price_cents, notes, cancel_reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      tenantId,
      parsed.data.patientId,
      parsed.data.professionalId,
      parsed.data.serviceId,
      parsed.data.roomId ?? null,
      startAt,
      endAt,
      'scheduled',
      parsed.data.priceCents ?? null,
      parsed.data.notes ?? null,
      parsed.data.cancelReason ?? null,
      createdAt,
    ],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'appointment.created',
    entityType: 'appointment',
    entityId: id,
    metadata: { patientId: parsed.data.patientId, professionalId: parsed.data.professionalId, startAt, endAt },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      patientId: parsed.data.patientId,
      professionalId: parsed.data.professionalId,
      serviceId: parsed.data.serviceId,
      roomId: parsed.data.roomId,
      startAt,
      endAt,
      status: 'scheduled',
      priceCents: parsed.data.priceCents,
      notes: parsed.data.notes,
      createdAt,
    },
  })
})

router.patch('/:appointmentId', async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const role = req.auth!.role
  const appointmentId = req.params.appointmentId

  const currentRows = await dbQuery<{
    id: string
    patient_id: string
    professional_id: string
    service_id: string
    room_id: string | null
    start_at: string
    end_at: string
    status: string
    cancel_reason: string | null
  }>(
    'SELECT id, patient_id, professional_id, service_id, room_id, start_at, end_at, status, cancel_reason FROM appointments WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [appointmentId, tenantId],
  )
  const current = currentRows[0]
  if (!current) {
    res.status(404).json({ success: false, error: { message: 'Atendimento não encontrado' } })
    return
  }

  const isStaff = role === 'admin' || role === 'gestor' || role === 'recepcao'
  if (!isStaff) {
    const professionalId = await getCurrentProfessionalIdByEmail(tenantId, req.auth!.email)
    if (!professionalId || professionalId !== current.professional_id) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    const allowed = new Set(['status', 'notes', 'cancelReason'])
    const keys = Object.keys(parsed.data)
    if (keys.some((k) => !allowed.has(k))) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
  }

  const nextPatientId = parsed.data.patientId ?? current.patient_id
  const nextProfessionalId = parsed.data.professionalId ?? current.professional_id
  const nextServiceId = parsed.data.serviceId ?? current.service_id
  const nextRoomId = parsed.data.roomId === undefined ? current.room_id : parsed.data.roomId

  const nextStartAt = parsed.data.startAt ? new Date(parseIsoMs(parsed.data.startAt)).toISOString() : current.start_at
  let nextEndAt = parsed.data.endAt ? new Date(parseIsoMs(parsed.data.endAt)).toISOString() : current.end_at

  if (parsed.data.startAt && !parsed.data.endAt) {
    const duration = await getServiceDurationMinutes(tenantId, nextServiceId)
    if (duration) nextEndAt = addMinutes(nextStartAt, duration)
  }

  if (parseIsoMs(nextEndAt) <= parseIsoMs(nextStartAt)) {
    res.status(400).json({ success: false, error: { message: 'endAt deve ser maior que startAt' } })
    return
  }

  const nextStatus = parsed.data.status ?? current.status
  if (nextStatus !== 'cancelled') {
    await ensureNoProfessionalConflict({
      tenantId,
      professionalId: nextProfessionalId,
      startAt: nextStartAt,
      endAt: nextEndAt,
      ignoreAppointmentId: appointmentId,
    })
    if (nextRoomId) {
      await ensureRoomCapacity({
        tenantId,
        roomId: nextRoomId,
        startAt: nextStartAt,
        endAt: nextEndAt,
        ignoreAppointmentId: appointmentId,
      })
    }
  }

  const updates: string[] = []
  const params: unknown[] = []

  if (parsed.data.patientId) {
    updates.push('patient_id = ?')
    params.push(nextPatientId)
  }
  if (parsed.data.professionalId) {
    updates.push('professional_id = ?')
    params.push(nextProfessionalId)
  }
  if (parsed.data.serviceId) {
    updates.push('service_id = ?')
    params.push(nextServiceId)
  }
  if (parsed.data.roomId !== undefined) {
    updates.push('room_id = ?')
    params.push(nextRoomId)
  }
  if (parsed.data.startAt) {
    updates.push('start_at = ?')
    params.push(nextStartAt)
  }
  if (parsed.data.endAt || (parsed.data.startAt && !parsed.data.endAt)) {
    updates.push('end_at = ?')
    params.push(nextEndAt)
  }
  if (parsed.data.status) {
    updates.push('status = ?')
    params.push(nextStatus)
  }
  if (parsed.data.priceCents !== undefined) {
    updates.push('price_cents = ?')
    params.push(parsed.data.priceCents)
  }
  if (parsed.data.notes !== undefined) {
    updates.push('notes = ?')
    params.push(parsed.data.notes)
  }
  if (parsed.data.cancelReason !== undefined) {
    updates.push('cancel_reason = ?')
    params.push(parsed.data.cancelReason)
  }

  if (updates.length === 0) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(appointmentId, tenantId)
  await dbRun(`UPDATE appointments SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'appointment.updated',
    entityType: 'appointment',
    entityId: appointmentId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router
