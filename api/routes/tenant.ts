import { Router, type Request, type Response } from 'express'
import { dbQuery } from '../lib/db.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.use(requireAuth)

router.get('/', async (req: Request, res: Response): Promise<void> => {
  const tenantId = req.auth!.tenantId
  const rows = await dbQuery<{ id: string; name: string }>('SELECT id, name FROM tenants WHERE id = ? LIMIT 1;', [tenantId])
  const t = rows[0]
  if (!t) {
    res.status(404).json({ success: false, error: { message: 'Tenant not found' } })
    return
  }
  res.status(200).json({ success: true, data: { id: t.id, name: t.name } })
})

export default router

