import { Router, type Request, type Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { dbQuery, dbRun, auditEvent } from '../lib/db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const fieldSchema = z.object({
  key: z.string().min(2).max(60),
  label: z.string().min(2).max(200),
  type: z.enum(['text', 'number', 'select']),
  required: z.boolean().default(false),
  options: z.array(z.string().min(1).max(80)).max(50).optional(),
  order: z.number().int().min(0).max(1000),
})

const createSchema = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(2000).optional(),
  fields: z.array(fieldSchema).min(1).max(100),
})

const patchSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  description: z.string().max(2000).nullable().optional(),
  isActive: z.boolean().optional(),
  fields: z.array(fieldSchema).min(1).max(100).optional(),
})

router.use(requireAuth)

router.get('/', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{ id: string; name: string; description: string | null; is_active: number; created_at: string }>(
    'SELECT id, name, description, is_active, created_at FROM clinical_forms WHERE tenant_id = ? ORDER BY created_at DESC;',
    [tenantId],
  )
  res.status(200).json({
    success: true,
    data: rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description ?? undefined,
      isActive: r.is_active === 1,
      createdAt: r.created_at,
    })),
  })
})

router.get('/:formId', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const formId = req.params.formId
  const forms = await dbQuery<{ id: string; name: string; description: string | null; is_active: number; created_at: string }>(
    'SELECT id, name, description, is_active, created_at FROM clinical_forms WHERE id = ? AND tenant_id = ? LIMIT 1;',
    [formId, tenantId],
  )
  const f = forms[0]
  if (!f) {
    res.status(404).json({ success: false, error: { message: 'Formulário não encontrado' } })
    return
  }
  const fields = await dbQuery<{
    id: string
    field_key: string
    label: string
    field_type: string
    required: number
    options_json: string | null
    order_index: number
  }>(
    `SELECT id, field_key, label, field_type, required, options_json, order_index
     FROM clinical_form_fields
     WHERE tenant_id = ? AND form_id = ?
     ORDER BY order_index ASC;`,
    [tenantId, formId],
  )
  res.status(200).json({
    success: true,
    data: {
      id: f.id,
      name: f.name,
      description: f.description ?? undefined,
      isActive: f.is_active === 1,
      createdAt: f.created_at,
      fields: fields.map((x) => ({
        id: x.id,
        key: x.field_key,
        label: x.label,
        type: x.field_type,
        required: x.required === 1,
        options: x.options_json ? (JSON.parse(x.options_json) as string[]) : undefined,
        order: x.order_index,
      })),
    },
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
  const formId = crypto.randomUUID()
  const createdAt = new Date().toISOString()

  const keys = new Set<string>()
  for (const f of parsed.data.fields) {
    const k = f.key.trim()
    if (keys.has(k)) {
      res.status(400).json({ success: false, error: { message: 'Chave de campo duplicada no template' } })
      return
    }
    keys.add(k)
  }

  await dbRun(
    'INSERT INTO clinical_forms (id, tenant_id, name, description, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?);',
    [formId, tenantId, parsed.data.name, parsed.data.description ?? null, 1, createdAt],
  )
  for (const f of parsed.data.fields) {
    await dbRun(
      `INSERT INTO clinical_form_fields (id, tenant_id, form_id, field_key, label, field_type, required, options_json, order_index, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        crypto.randomUUID(),
        tenantId,
        formId,
        f.key.trim(),
        f.label,
        f.type,
        f.required ? 1 : 0,
        f.type === 'select' ? JSON.stringify(f.options ?? []) : null,
        f.order,
        createdAt,
      ],
    )
  }

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'clinical_form.created',
    entityType: 'clinical_form',
    entityId: formId,
    metadata: { name: parsed.data.name },
  })

  res.status(201).json({ success: true, data: { id: formId } })
})

router.patch('/:formId', requireRole(['admin', 'gestor']), async (req: Request, res: Response): Promise<void> => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ success: false, error: { message: 'Invalid input', details: parsed.error.flatten() } })
    return
  }
  const tenantId = req.auth!.tenantId
  const actorUserId = req.auth!.userId
  const formId = req.params.formId

  const exists = await dbQuery<{ id: string }>('SELECT id FROM clinical_forms WHERE id = ? AND tenant_id = ? LIMIT 1;', [formId, tenantId])
  if (!exists[0]) {
    res.status(404).json({ success: false, error: { message: 'Formulário não encontrado' } })
    return
  }

  const updates: string[] = []
  const params: unknown[] = []

  if (typeof parsed.data.name === 'string') {
    updates.push('name = ?')
    params.push(parsed.data.name)
  }
  if (parsed.data.description !== undefined) {
    updates.push('description = ?')
    params.push(parsed.data.description)
  }
  if (typeof parsed.data.isActive === 'boolean') {
    updates.push('is_active = ?')
    params.push(parsed.data.isActive ? 1 : 0)
  }

  if (updates.length > 0) {
    params.push(formId, tenantId)
    await dbRun(`UPDATE clinical_forms SET ${updates.join(', ')} WHERE id = ? AND tenant_id = ?;`, params)
  }

  if (parsed.data.fields) {
    const keys = new Set<string>()
    for (const f of parsed.data.fields) {
      const k = f.key.trim()
      if (keys.has(k)) {
        res.status(400).json({ success: false, error: { message: 'Chave de campo duplicada no template' } })
        return
      }
      keys.add(k)
    }

    await dbRun('DELETE FROM clinical_form_fields WHERE tenant_id = ? AND form_id = ?;', [tenantId, formId])
    const createdAt = new Date().toISOString()
    for (const f of parsed.data.fields) {
      await dbRun(
        `INSERT INTO clinical_form_fields (id, tenant_id, form_id, field_key, label, field_type, required, options_json, order_index, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          crypto.randomUUID(),
          tenantId,
          formId,
          f.key.trim(),
          f.label,
          f.type,
          f.required ? 1 : 0,
          f.type === 'select' ? JSON.stringify(f.options ?? []) : null,
          f.order,
          createdAt,
        ],
      )
    }
  }

  await auditEvent({
    id: crypto.randomUUID(),
    tenantId,
    actorUserId,
    action: 'clinical_form.updated',
    entityType: 'clinical_form',
    entityId: formId,
    metadata: parsed.data,
  })

  res.status(200).json({ success: true })
})

export default router

