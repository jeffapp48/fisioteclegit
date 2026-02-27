import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { auditEvent, dbQuery, dbRun } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import type { Role } from '../lib/authTypes.js'

const router = Router()

const MAX_BYTES = 10 * 1024 * 1024
const allowedMime = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'])

const uploadSchema = z.object({
  patientId: z.string().max(80).optional(),
  appointmentId: z.string().max(80).optional(),
  filename: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(120),
  dataBase64: z.string().min(20).max(30_000_000),
})

const listSchema = z.object({
  patientId: z.string().max(80).optional(),
  appointmentId: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).max(50_000).optional(),
})

async function getProfessionalIdByEmail(tenantId: string, email: string): Promise<string | null> {
  const rows = await dbQuery<{ id: string }>(
    'SELECT id FROM professionals WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1;',
    [tenantId, email.toLowerCase()],
  )
  return rows[0]?.id ?? null
}

async function getAppointment(tenantId: string, appointmentId: string): Promise<{ id: string; patientId: string; professionalId: string } | null> {
  const rows = await dbQuery<{ id: string; patient_id: string; professional_id: string }>(
    'SELECT id, patient_id, professional_id FROM appointments WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [appointmentId, tenantId],
  )
  const a = rows[0]
  if (!a) return null
  return { id: a.id, patientId: a.patient_id, professionalId: a.professional_id }
}

function assertMime(mimeType: string): void {
  if (!allowedMime.has(mimeType)) throw new Error('Tipo de arquivo não permitido')
}

function decodeBase64(dataBase64: string): Buffer {
  const cleaned = dataBase64.includes(',') ? dataBase64.split(',').pop()! : dataBase64
  const buf = Buffer.from(cleaned, 'base64')
  if (!buf.length) throw new Error('Arquivo inválido')
  if (buf.length > MAX_BYTES) throw new Error('Arquivo excede o tamanho máximo (10MB)')
  return buf
}

function sha256Hex(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex')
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

  if (!parsed.data.patientId && !parsed.data.appointmentId) {
    res.status(400).json({ success: false, error: { message: 'Informe patientId ou appointmentId' } })
    return
  }

  const where: string[] = ['tenant_id = ?']
  const params: unknown[] = [tenantId]

  if (parsed.data.patientId) {
    if (role === 'profissional') {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    where.push('patient_id = ?')
    params.push(parsed.data.patientId)
  }

  if (parsed.data.appointmentId) {
    if (role === 'profissional') {
      const appt = await getAppointment(tenantId, parsed.data.appointmentId)
      const pr = await getProfessionalIdByEmail(tenantId, req.auth!.email)
      if (!appt || !pr || pr !== appt.professionalId) {
        res.status(403).json({ success: false, error: { message: 'Forbidden' } })
        return
      }
    }
    where.push('appointment_id = ?')
    params.push(parsed.data.appointmentId)
  }

  const totalRows = await dbQuery<{ c: number }>(
    `SELECT COUNT(1) as c FROM attachments WHERE ${where.join(' AND ')};`,
    params,
  )
  const total = Number(totalRows[0]?.c ?? 0)

  const rows = await dbQuery<{
    id: string
    patient_id: string
    appointment_id: string | null
    uploader_user_id: string
    filename: string
    mime_type: string
    size_bytes: number
    sha256: string
    created_at: string
  }>(
    `SELECT id, patient_id, appointment_id, uploader_user_id, filename, mime_type, size_bytes, sha256, created_at
     FROM attachments
     WHERE ${where.join(' AND ')}
     ORDER BY created_at DESC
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
        appointmentId: r.appointment_id ?? undefined,
        uploaderUserId: r.uploader_user_id,
        filename: r.filename,
        mimeType: r.mime_type,
        sizeBytes: Number(r.size_bytes),
        sha256: r.sha256,
        createdAt: r.created_at,
      })),
    },
  })
})

router.post('/', async (req: Request, res: Response): Promise<void> => {
  const parsed = uploadSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }

  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const actorUserId = req.auth!.userId

  if (role === 'profissional' && !parsed.data.appointmentId) {
    res.status(403).json({ success: false, error: { message: 'Profissional deve anexar via atendimento' } })
    return
  }

  if (!parsed.data.patientId && !parsed.data.appointmentId) {
    res.status(400).json({ success: false, error: { message: 'Informe patientId ou appointmentId' } })
    return
  }

  let patientId = parsed.data.patientId
  let appointmentId: string | undefined = parsed.data.appointmentId

  if (appointmentId) {
    const appt = await getAppointment(tenantId, appointmentId)
    if (!appt) {
      res.status(400).json({ success: false, error: { message: 'Atendimento inválido' } })
      return
    }
    if (role === 'profissional') {
      const pr = await getProfessionalIdByEmail(tenantId, req.auth!.email)
      if (!pr || pr !== appt.professionalId) {
        res.status(403).json({ success: false, error: { message: 'Forbidden' } })
        return
      }
    }
    patientId = patientId ?? appt.patientId
    if (patientId !== appt.patientId) {
      res.status(400).json({ success: false, error: { message: 'patientId não confere com o atendimento' } })
      return
    }
  }

  if (!patientId) {
    res.status(400).json({ success: false, error: { message: 'patientId é obrigatório quando não há atendimento' } })
    return
  }

  if ((['admin', 'gestor', 'recepcao'] as Role[]).includes(role)) {
    const p = await dbQuery<{ id: string }>('SELECT id FROM patients WHERE id = ? AND tenant_id = ? LIMIT 1;', [patientId, tenantId])
    if (!p[0]) {
      res.status(400).json({ success: false, error: { message: 'Paciente inválido' } })
      return
    }
  }

  try {
    assertMime(parsed.data.mimeType)
    const buf = decodeBase64(parsed.data.dataBase64)
    const hash = sha256Hex(buf)
    const id = crypto.randomUUID()
    const createdAt = new Date().toISOString()
    await dbRun(
      `INSERT INTO attachments (id, tenant_id, patient_id, appointment_id, uploader_user_id, filename, mime_type, size_bytes, sha256, data_base64, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        tenantId,
        patientId,
        appointmentId ?? null,
        actorUserId,
        parsed.data.filename,
        parsed.data.mimeType,
        buf.length,
        hash,
        buf.toString('base64'),
        createdAt,
      ],
    )
    await auditEvent({
      id: crypto.randomUUID(),
      tenantId,
      actorUserId,
      action: 'attachment.created',
      entityType: 'attachment',
      entityId: id,
      metadata: { filename: parsed.data.filename, mimeType: parsed.data.mimeType, sizeBytes: buf.length, patientId, appointmentId },
    })
    res.status(201).json({
      success: true,
      data: {
        id,
        patientId,
        appointmentId,
        filename: parsed.data.filename,
        mimeType: parsed.data.mimeType,
        sizeBytes: buf.length,
        sha256: hash,
        createdAt,
      },
    })
  } catch (err) {
    res.status(400).json({ success: false, error: { message: err instanceof Error ? err.message : 'Upload inválido' } })
  }
})

router.get('/:attachmentId/download', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const role = req.auth!.role
  const actorUserId = req.auth!.userId
  const attachmentId = req.params.attachmentId

  const rows = await dbQuery<{
    id: string
    patient_id: string
    appointment_id: string | null
    filename: string
    mime_type: string
    data_base64: string
  }>(
    'SELECT id, patient_id, appointment_id, filename, mime_type, data_base64 FROM attachments WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [attachmentId, tenantId],
  )
  const a = rows[0]
  if (!a) {
    res.status(404).json({ success: false, error: { message: 'Anexo não encontrado' } })
    return
  }

  if (role === 'profissional') {
    if (!a.appointment_id) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
    const appt = await getAppointment(tenantId, a.appointment_id)
    const pr = await getProfessionalIdByEmail(tenantId, req.auth!.email)
    if (!appt || !pr || pr !== appt.professionalId) {
      res.status(403).json({ success: false, error: { message: 'Forbidden' } })
      return
    }
  }

  const buf = Buffer.from(a.data_base64, 'base64')
  res.setHeader('content-type', a.mime_type)
  res.setHeader('content-disposition', `attachment; filename="${a.filename.replace(/\"/g, '')}"`)

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'attachment.downloaded',
    entityType: 'attachment',
    entityId: attachmentId,
    metadata: { filename: a.filename, patientId: a.patient_id, appointmentId: a.appointment_id ?? undefined },
  })

  res.status(200).send(buf)
})

export default router
