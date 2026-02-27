/**
 * This is a API server
 */

import 'express-async-errors'
import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import authRoutes from './routes/auth.js'
import usersRoutes from './routes/users.js'
import tenantRoutes from './routes/tenant.js'
import professionalsRoutes from './routes/professionals.js'
import servicesRoutes from './routes/services.js'
import roomsRoutes from './routes/rooms.js'
import patientsRoutes from './routes/patients.js'
import appointmentsRoutes from './routes/appointments.js'
import clinicalFormsRoutes from './routes/clinicalForms.js'
import clinicalResponsesRoutes from './routes/clinicalResponses.js'
import attachmentsRoutes from './routes/attachments.js'
import receivablesRoutes from './routes/receivables.js'
import reportsRoutes from './routes/reports.js'
import auditRoutes from './routes/audit.js'
import { dbScalarNumber } from './lib/db.js'

// for esm mode
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// load env
dotenv.config()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

/**
 * API Routes
 */
app.use('/api/auth', authRoutes)
app.use('/api/users', usersRoutes)
app.use('/api/tenant', tenantRoutes)
app.use('/api/professionals', professionalsRoutes)
app.use('/api/services', servicesRoutes)
app.use('/api/rooms', roomsRoutes)
app.use('/api/patients', patientsRoutes)
app.use('/api/appointments', appointmentsRoutes)
app.use('/api/clinical/forms', clinicalFormsRoutes)
app.use('/api/clinical/responses', clinicalResponsesRoutes)
app.use('/api/attachments', attachmentsRoutes)
app.use('/api/finance/receivables', receivablesRoutes)
app.use('/api/reports', reportsRoutes)
app.use('/api/audit', auditRoutes)

/**
 * health
 */
app.use(
  '/api/health',
  async (_req: Request, res: Response): Promise<void> => {
    const dbConfigured = Boolean(
      (process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL ?? process.env.POSTGRES_URL)?.trim(),
    )
    try {
      await dbScalarNumber('SELECT 1 as value;')
      res.status(200).json({ success: true, message: 'ok', dbConfigured, dbProbe: 'ok' })
    } catch {
      res.status(200).json({ success: true, message: 'ok', dbConfigured, dbProbe: 'fail' })
    }
  },
)

/**
 * error handler middleware
 */
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  const requestId = (req.headers['x-request-id'] as string | undefined) ?? undefined
  const isDev = process.env.NODE_ENV !== 'production'

  console.error('API_ERROR', {
    requestId,
    method: req.method,
    url: req.originalUrl,
    message: error.message,
    name: error.name,
  })
  if (isDev && error.stack) console.error(error.stack)

  res.status(500).json({
    success: false,
    error: {
      message: isDev ? error.message : 'Server internal error',
      requestId,
    },
  })
})

/**
 * 404 handler
 */
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'API not found',
  })
})

export default app
