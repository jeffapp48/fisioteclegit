import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import type { Role } from '../lib/authTypes.js'

const router = Router()

const listSchema = z.object({
  appointmentId: z.string().max(80).optional(),
  patientId: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
})

const createSchema = z.object({
  formId: z.string().min(1).max(80),
  appointmentId: z.string().min(1).max(80),
  patientId: z.string().min(1).max(80),
  status: z.enum(['draft', 'final']).default('draft'),
  answers: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
})

const patchSchema = z.object({
  status: z.enum(['draft', 'final']).optional(),
  answers: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
})

async function getProfessionalIdByEmail(tenantId: string, email: string): Promise<string | null> {
  const rows = await dbQuery<{ id: string }>(
    'SELECT id FROM professionals WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1;',
    [tenantId, email.toLowerCase()],
  )
  return rows[0]?.id ?? null
}

async function ensureRoleCanAccessAppointment(input: {
  tenantId: string
  role: Role
  email: string
  appointmentId: string
}): Promise<{ patientId: string; professionalId: string } | null> {
  const rows = await dbQuery<{ patient_id: string; professional_id: string }>(
    'SELECT patient_id, professional_id FROM appointments WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [input.appointmentId, input.tenantId],
  )
  const appt = rows[0]
  if (!appt) return null
  if ((['admin', 'gestor'] as Role[]).includes(input.role)) return { patientId: appt.patient_id, professionalId: appt.professional_id }
  if (input.role === 'recepcao') return null

  const professionalId = await getProfessionalIdByEmail(input.tenantId, input.email)
  if (!professionalId || professionalId !== appt.professional_id) return null
  return { patientId: appt.patient_id, professionalId: appt.professional_id }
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
  const limit = parsed.data.limit ?? 100
  const offset = parsed.data.offset ?? 0

  if (!parsed.data.appointmentId && !parsed.data.patientId) {
    res.status(400).json({ success: false, error: { message: 'Informe appointmentId ou patientId' } })
    return
  }

  const where: string[] = ['r.tenant_id = ?']
  const params: unknown[] = [tenantId]
  let restrictProfessionalId: string | null = null
  if (role === 'profissional') {
    restrictProfessionalId = await getProfessionalIdByEmail(tenantId, req.auth!.email)
    if (!restrictProfessionalId) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
  }

  if (parsed.data.appointmentId) {
    const access = await ensureRoleCanAccessAppointment({ tenantId, role, email: req.auth!.email, appointmentId: parsed.data.appointmentId })
    if (!access) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    where.push('r.appointment_id = ?')
    params.push(parsed.data.appointmentId)
  }

  if (parsed.data.patientId) {
    if ((['admin', 'gestor', 'profissional'] as Role[]).includes(role)) {
      where.push('r.patient_id = ?')
      params.push(parsed.data.patientId)
    } else {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
  }

  if (restrictProfessionalId) {
    where.push('a.professional_id = ?')
    params.push(restrictProfessionalId)
  }

  const totalRows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c
     FROM clinical_form_responses r
     JOIN clinical_forms f ON f.id = r.form_id AND f.tenant_id = r.tenant_id
     JOIN appointments a ON a.id = r.appointment_id AND a.tenant_id = r.tenant_id
     WHERE ${where.join(' AND ')};`,
    params,
  )
  const total = Number(totalRows[0]?.c ?? 0)

  const rows = await dbQuery<{
    id: string
    form_id: string
    appointment_id: string
    patient_id: string
    author_user_id: string
    status: string
    answers_json: string | null
    created_at: string
    updated_at: string
    form_name: string
  }>(
    `SELECT r.id, r.form_id, r.appointment_id, r.patient_id, r.author_user_id, r.status, r.answers_json, r.created_at, r.updated_at,
            f.name as form_name
     FROM clinical_form_responses r
     JOIN clinical_forms f ON f.id = r.form_id AND f.tenant_id = r.tenant_id
     JOIN appointments a ON a.id = r.appointment_id AND a.tenant_id = r.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY r.updated_at DESC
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
        formId: r.form_id,
        formName: r.form_name,
        appointmentId: r.appointment_id,
        patientId: r.patient_id,
        authorUserId: r.author_user_id,
        status: r.status,
        answers: r.answers_json ? (JSON.parse(r.answers_json) as Record<string, unknown>) : {},
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    },
  })
})

router.post('/', requireRole(['admin', 'gestor', 'profissional']), async (req: Request, res: Response): Promise<void> => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const actorUserId = req.auth!.userId

  const apptAccess = await ensureRoleCanAccessAppointment({
    tenantId,
    role,
    email: req.auth!.email,
    appointmentId: parsed.data.appointmentId,
  })
  if (!apptAccess) {
    res.status(403).json({ success: false, error: { message: 'Forbidden' } })
    return
  }
  if (apptAccess.patientId !== parsed.data.patientId) {
    res.status(400).json({ success: false, error: { message: 'patientId não confere com o atendimento' } })
    return
  }

  const formRows = await dbQuery<{ id: string; is_active: number }>(
    'SELECT id, is_active FROM clinical_forms WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [parsed.data.formId, tenantId],
  )
  const form = formRows[0]
  if (!form || form.is_active !== 1) {
    res.status(400).json({ success: false, error: { message: 'Formulário inválido' } })
    return
  }

  const existing = await dbQuery<{ id: string }>(
    'SELECT id FROM clinical_form_responses WHERE tenant_id = ? AND appointment_id = ? AND form_id = ? LIMIT 1;',
    [tenantId, parsed.data.appointmentId, parsed.data.formId],
  )
  if (existing[0]) {
    res.status(409).json({ success: false, error: { message: 'Já existe avaliação para este atendimento e template' } })
    return
  }

  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  await dbRun(
    `INSERT INTO clinical_form_responses (id, tenant_id, form_id, appointment_id, patient_id, author_user_id, status, answers_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      tenantId,
      parsed.data.formId,
      parsed.data.appointmentId,
      parsed.data.patientId,
      actorUserId,
      parsed.data.status,
      parsed.data.answers ? JSON.stringify(parsed.data.answers) : null,
      now,
      now,
    ],
  )

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'clinical_response.created',
    entityType: 'clinical_response',
    entityId: id,
    metadata: { appointmentId: parsed.data.appointmentId, formId: parsed.data.formId, status: parsed.data.status },
  })
  if (parsed.data.status === 'final') {
    await auditEvent({
      id: crypto.randomUUID(),
      tenantId,
      actorUserId,
      action: 'clinical_response.finalized',
      entityType: 'clinical_response',
      entityId: id,
      metadata: { appointmentId: parsed.data.appointmentId, formId: parsed.data.formId },
    })
  }

  res.status(201).json({ success: true, data: { id } })
})

router.patch('/:responseId', requireRole(['admin', 'gestor', 'profissional']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const actorUserId = req.auth!.userId
  const responseId = req.params.responseId

  const rows = await dbQuery<{ id: string; appointment_id: string; status: string }>(
    'SELECT id, appointment_id, status FROM clinical_form_responses WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [responseId, tenantId],
  )
  const current = rows[0]
  if (!current) {
    res.status(404).json({ success: false, error: { message: 'Avaliação não encontrada' } })
    return
  }

  const access = await ensureRoleCanAccessAppointment({ tenantId, role, email: req.auth!.email, appointmentId: current.appointment_id })
  if (!access) {
    res.status(403).json({ success: false, error: { message: 'Forbidden' } })
    return
  }

  if (current.status === 'final' && (parsed.data.status !== undefined || parsed.data.answers !== undefined)) {
    res.status(409).json({ success: false, error: { message: 'Avaliação já finalizada' } })
    return
  }

  const updates: string[] = ['updated_at = ?']
  const params: unknown[] = [new Date().toISOString()]
  if (parsed.data.status) {
    updates.push('status = ?')
    params.push(parsed.data.status)
  }
  if (parsed.data.answers) {
    updates.push('answers_json = ?')
    params.push(JSON.stringify(parsed.data.answers))
  }
  params.push(responseId, tenantId)
  await dbRun(`UPDATE clinical_form_responses SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'clinical_response.updated',
    entityType: 'clinical_response',
    entityId: responseId,
    metadata: parsed.data,
  })
  if (parsed.data.status === 'final') {
    await auditEvent({
      id: crypto.randomUUID(),
      tenantId,
      actorUserId,
      action: 'clinical_response.finalized',
      entityType: 'clinical_response',
      entityId: responseId,
      metadata: { appointmentId: current.appointment_id },
    })
  }

  res.status(200).json({ success: true })
})

export default router
