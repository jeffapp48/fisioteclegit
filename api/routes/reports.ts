import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { dbQuery } from '../lib/db.js'
import { parseIsoToISOString } from '../lib/iso.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

const router = Router()

const periodSchema = z.object({
  start: z.string().min(1).max(60),
  end: z.string().min(1).max(60),
  professionalId: z.string().max(80).optional(),
})

router.use(requireAuth)
router.use(requireRole(['admin', 'gestor']))

router.get('/appointments', async (req: Request, res: Response): Promise<void> => {
  const parsed = periodSchema.safeParse(req.query)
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

  const where: string[] = ['a.tenant_id = ?', 'a.start_at >= ?', 'a.start_at < ?']
  const params: unknown[] = [tenantId, start, end]
  if (parsed.data.professionalId) {
    where.push('a.professional_id = ?')
    params.push(parsed.data.professionalId)
  }

  const rows = await dbQuery<{
    professional_id: string
    professional_name: string
    status: string
    c: number
  }>(
    `SELECT a.professional_id, pr.full_name as professional_name, a.status, COUNT(1) as c
     FROM appointments a
     JOIN professionals pr ON pr.id = a.professional_id AND pr.tenant_id = a.tenant_id
     WHERE ${where.join(' AND ')}
     GROUP BY a.professional_id, pr.full_name, a.status
     ORDER BY professional_name ASC;`,
    params,
  )

  const byProfessional = new Map<
    string,
    {
      professionalId: string
      professionalName: string
      totalsByStatus: Record<string, number>
      total: number
    }
  >()
  const overallByStatus: Record<string, number> = {}

  for (const r of rows) {
    const pid = r.professional_id
    const status = r.status
    const count = Number(r.c ?? 0)
    const existing = byProfessional.get(pid) ?? {
      professionalId: pid,
      professionalName: r.professional_name,
      totalsByStatus: {},
      total: 0,
    }
    existing.totalsByStatus[status] = (existing.totalsByStatus[status] ?? 0) + count
    existing.total += count
    byProfessional.set(pid, existing)
    overallByStatus[status] = (overallByStatus[status] ?? 0) + count
  }

  const overallTotal = Object.values(overallByStatus).reduce((a, b) => a + b, 0)

  res.status(200).json({
    success: true,
    data: {
      start,
      end,
      overall: { total: overallTotal, totalsByStatus: overallByStatus },
      byProfessional: Array.from(byProfessional.values()),
    },
  })
})

router.get('/no-shows', async (req: Request, res: Response): Promise<void> => {
  const parsed = periodSchema.safeParse(req.query)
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

  const where: string[] = ['a.tenant_id = ?', 'a.start_at >= ?', 'a.start_at < ?']
  const params: unknown[] = [tenantId, start, end]
  if (parsed.data.professionalId) {
    where.push('a.professional_id = ?')
    params.push(parsed.data.professionalId)
  }

  const overall = await dbQuery<{ status: string; c: number }>(
    `SELECT a.status as status, COUNT(1) as c
     FROM appointments a
     WHERE ${where.join(' AND ')}
     GROUP BY a.status;`,
    params,
  )

  const counts: Record<string, number> = {}
  for (const r of overall) counts[r.status] = Number(r.c ?? 0)

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const noShow = counts['no_show'] ?? 0
  const cancelled = counts['cancelled'] ?? 0
  const noShowRate = total > 0 ? noShow / total : 0
  const cancelRate = total > 0 ? cancelled / total : 0

  const byProfessional = await dbQuery<{ professional_id: string; professional_name: string; no_show: number; cancelled: number; total: number }>(
    `SELECT a.professional_id,
            pr.full_name as professional_name,
            SUM(CASE WHEN a.status = 'no_show' THEN 1 ELSE 0 END) as no_show,
            SUM(CASE WHEN a.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
            COUNT(1) as total
     FROM appointments a
     JOIN professionals pr ON pr.id = a.professional_id AND pr.tenant_id = a.tenant_id
     WHERE ${where.join(' AND ')}
     GROUP BY a.professional_id, pr.full_name
     ORDER BY total DESC;`,
    params,
  )

  res.status(200).json({
    success: true,
    data: {
      start,
      end,
      overall: { total, noShow, cancelled, noShowRate, cancelRate },
      byProfessional: byProfessional.map((r) => ({
        professionalId: r.professional_id,
        professionalName: r.professional_name,
        total: Number(r.total ?? 0),
        noShow: Number(r.no_show ?? 0),
        cancelled: Number(r.cancelled ?? 0),
        noShowRate: Number(r.total ?? 0) > 0 ? Number(r.no_show ?? 0) / Number(r.total ?? 1) : 0,
        cancelRate: Number(r.total ?? 0) > 0 ? Number(r.cancelled ?? 0) / Number(r.total ?? 1) : 0,
      })),
    },
  })
})

export default router
