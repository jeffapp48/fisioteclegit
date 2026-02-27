import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { auditEvent, dbQuery, dbRun } from '../lib/db.js'
import { parseIsoToISOString } from '../lib/iso.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const listSchema = z.object({
  start: z.string().min(1).max(60),
  end: z.string().min(1).max(60),
  status: z.enum(['pending', 'paid', 'reversed']).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
})

const createSchema = z.object({
  appointmentId: z.string().min(1).max(80),
  patientId: z.string().min(1).max(80),
  status: z.enum(['pending', 'paid', 'reversed']).default('paid'),
  amountCents: z.number().int().min(0).max(100_000_000),
  paymentMethod: z.string().min(2).max(80),
  receivedAt: z.string().max(60).optional(),
  notes: z.string().max(5000).optional(),
})

const patchSchema = z.object({
  status: z.enum(['pending', 'paid', 'reversed']).optional(),
  amountCents: z.number().int().min(0).max(100_000_000).optional(),
  paymentMethod: z.string().min(2).max(80).optional(),
  receivedAt: z.string().max(60).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
})

function parseIso(value: string): string {
  return parseIsoToISOString(value)
}

router.use(requireAuth)

router.get('/', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const parsed = listSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const start = parseIso(parsed.data.start)
  const end = parseIso(parsed.data.end)
  const limit = parsed.data.limit ?? 100
  const offset = parsed.data.offset ?? 0

  const where: string[] = ['r.tenant_id = ?', 'COALESCE(r.received_at, r.created_at) >= ?', 'COALESCE(r.received_at, r.created_at) < ?']
  const params: unknown[] = [tenantId, start, end]
  if (parsed.data.status) {
    where.push('r.status = ?')
    params.push(parsed.data.status)
  }

  const totalRows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c
     FROM receivables r
     WHERE ${where.join(' AND ')};`,
    params,
  )
  const total = Number(totalRows[0]?.c ?? 0)

  const rows = await dbQuery<{
    id: string
    appointment_id: string
    patient_id: string
    status: string
    amount_cents: number
    payment_method: string
    received_at: string | null
    notes: string | null
    created_at: string
    updated_at: string
    patient_name: string
    appointment_start_at: string
  }>(
    `SELECT r.id, r.appointment_id, r.patient_id, r.status, r.amount_cents, r.payment_method, r.received_at, r.notes, r.created_at, r.updated_at,
            p.full_name as patient_name,
            a.start_at as appointment_start_at
     FROM receivables r
     JOIN patients p ON p.id = r.patient_id AND p.tenant_id = r.tenant_id
     JOIN appointments a ON a.id = r.appointment_id AND a.tenant_id = r.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY COALESCE(r.received_at, r.created_at) DESC
     LIMIT ? OFFSET ?;`,
    [...params, limit, offset],
  )

  const totalPaidCents = rows
    .filter((r) => r.status === 'paid')
    .reduce((acc, r) => acc + Number(r.amount_cents ?? 0), 0)

  res.status(200).json({
    success: true,
    data: {
      totalPaidCents,
      total,
      limit,
      offset,
      items: rows.map((r) => ({
        id: r.id,
        appointmentId: r.appointment_id,
        patientId: r.patient_id,
        patientName: r.patient_name,
        appointmentStartAt: r.appointment_start_at,
        status: r.status,
        amountCents: Number(r.amount_cents),
        paymentMethod: r.payment_method,
        receivedAt: r.received_at ?? undefined,
        notes: r.notes ?? undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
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

  const appt = await dbQuery<{ id: string; patient_id: string; price_cents: number | null }>(
    'SELECT id, patient_id, price_cents FROM appointments WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [parsed.data.appointmentId, tenantId],
  )
  const a = appt[0]
  if (!a) {
    res.status(400).json({ success: false, error: { message: 'Atendimento inválido' } })
    return
  }
  if (a.patient_id !== parsed.data.patientId) {
    res.status(400).json({ success: false, error: { message: 'patientId não confere com o atendimento' } })
    return
  }

  if (parsed.data.status === 'paid' && !parsed.data.receivedAt) {
    res.status(400).json({ success: false, error: { message: 'receivedAt é obrigatório quando status é pago' } })
    return
  }

  const receivedAt = parsed.data.receivedAt ? parseIso(parsed.data.receivedAt) : null
  const now = new Date().toISOString()
  const id = crypto.randomUUID()

  try {
    await dbRun(
      `INSERT INTO receivables (id, tenant_id, appointment_id, patient_id, status, amount_cents, payment_method, received_at, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        tenantId,
        parsed.data.appointmentId,
        parsed.data.patientId,
        parsed.data.status,
        parsed.data.amountCents,
        parsed.data.paymentMethod,
        receivedAt,
        parsed.data.notes ?? null,
        now,
        now,
      ],
    )
  } catch (err) {
    res.status(409).json({ success: false, error: { message: 'Já existe recebível para este atendimento' } })
    return
  }

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'receivable.created',
    entityType: 'receivable',
    entityId: id,
    metadata: { appointmentId: parsed.data.appointmentId, patientId: parsed.data.patientId, status: parsed.data.status, amountCents: parsed.data.amountCents },
  })

  res.status(201).json({
    success: true,
    data: {
      id,
      appointmentId: parsed.data.appointmentId,
      patientId: parsed.data.patientId,
      status: parsed.data.status,
      amountCents: parsed.data.amountCents,
      paymentMethod: parsed.data.paymentMethod,
      receivedAt: receivedAt ?? undefined,
      notes: parsed.data.notes,
      createdAt: now,
      updatedAt: now,
    },
  })
})

router.patch('/:receivableId', requireRole(['admin', 'gestor', 'recepcao']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const receivableId = req.params.receivableId

  const current = await dbQuery<{ id: string; status: string }>(
    'SELECT id, status FROM receivables WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [receivableId, tenantId],
  )
  if (!current[0]) {
    res.status(404).json({ success: false, error: { message: 'Recebível não encontrado' } })
    return
  }

  const nextStatus = parsed.data.status
  if (nextStatus === 'paid' && parsed.data.receivedAt === undefined) {
    res.status(400).json({ success: false, error: { message: 'receivedAt é obrigatório quando status é pago' } })
    return
  }

  const updates: string[] = ['updated_at = ?']
  const params: unknown[] = [new Date().toISOString()]

  if (parsed.data.status) {
    updates.push('status = ?')
    params.push(parsed.data.status)
  }
  if (typeof parsed.data.amountCents === 'number') {
    updates.push('amount_cents = ?')
    params.push(parsed.data.amountCents)
  }
  if (typeof parsed.data.paymentMethod === 'string') {
    updates.push('payment_method = ?')
    params.push(parsed.data.paymentMethod)
  }
  if (parsed.data.receivedAt !== undefined) {
    updates.push('received_at = ?')
    params.push(parsed.data.receivedAt === null ? null : parseIso(parsed.data.receivedAt))
  }
  if (parsed.data.notes !== undefined) {
    updates.push('notes = ?')
    params.push(parsed.data.notes)
  }

  if (updates.length === 1) {
    res.status(400).json({ success: false, error: { message: 'No updates provided' } })
    return
  }

  params.push(receivableId, tenantId)
  await dbRun(`UPDATE receivables SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'receivable.updated',
    entityType: 'receivable',
    entityId: receivableId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router
