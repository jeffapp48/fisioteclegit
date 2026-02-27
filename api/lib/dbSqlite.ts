import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'
import initSqlJs from 'sql.js'
import type { Database, SqlJsStatic } from 'sql.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const require = createRequire(import.meta.url)
const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm')
const wasmDir = path.dirname(wasmPath)

const defaultDataDir = path.resolve(__dirname, '..', 'data')
const dataDir = process.env.VERCEL ? path.join('/tmp', 'fisiotecle') : defaultDataDir
const dbFilePath = process.env.DB_FILE_PATH ? process.env.DB_FILE_PATH : path.join(dataDir, 'fisiotecle.sqlite')

let sqlPromise: Promise<SqlJsStatic> | null = null
let dbPromise: Promise<Database> | null = null
let opQueue: Promise<unknown> = Promise.resolve()

function nowIso(): string {
  return new Date().toISOString()
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true })
}

async function loadSql(): Promise<SqlJsStatic> {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({ locateFile: (file) => path.join(wasmDir, file) })
  }
  return sqlPromise
}

async function loadDb(): Promise<Database> {
  if (dbPromise) return dbPromise
  dbPromise = (async () => {
    const SQL = await loadSql()
    await ensureDir(dataDir)
    let db: Database
    try {
      const bytes = await fs.readFile(dbFilePath)
      db = new SQL.Database(bytes)
    } catch {
      db = new SQL.Database()
    }
    migrate(db)
    await persist(db)
    return db
  })()
  return dbPromise
}

function migrate(db: Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(email)
    );
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      birth_date TEXT,
      cpf TEXT,
      cep TEXT,
      address_line TEXT,
      address_number TEXT,
      address_complement TEXT,
      neighborhood TEXT,
      city TEXT,
      state TEXT,
      email TEXT,
      phone TEXT,
      whatsapp TEXT,
      preferred_payment_method TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS professionals (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      cpf TEXT,
      professional_registry TEXT,
      phone TEXT,
      whatsapp TEXT,
      email TEXT,
      specialties_json TEXT,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      group_name TEXT,
      plan_kind TEXT,
      frequency_per_week INTEGER,
      billing_period TEXT,
      sessions_count INTEGER,
      default_duration_minutes INTEGER,
      base_price_cents INTEGER,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      capacity_per_slot INTEGER NOT NULL,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      professional_id TEXT NOT NULL,
      service_id TEXT NOT NULL,
      room_id TEXT,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      status TEXT NOT NULL,
      price_cents INTEGER,
      notes TEXT,
      cancel_reason TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clinical_forms (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clinical_form_fields (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      form_id TEXT NOT NULL,
      field_key TEXT NOT NULL,
      label TEXT NOT NULL,
      field_type TEXT NOT NULL,
      required INTEGER NOT NULL,
      options_json TEXT,
      order_index INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clinical_form_responses (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      form_id TEXT NOT NULL,
      appointment_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      author_user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      answers_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS attachments (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      appointment_id TEXT,
      uploader_user_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS receivables (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      appointment_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      status TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      received_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      actor_user_id TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      metadata_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_patients_tenant ON patients(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_patients_search ON patients(tenant_id, full_name, cpf);
    CREATE INDEX IF NOT EXISTS idx_professionals_tenant ON professionals(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_professionals_email ON professionals(tenant_id, email);
    CREATE INDEX IF NOT EXISTS idx_services_tenant ON services(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_services_group ON services(tenant_id, group_name, created_at);
    CREATE INDEX IF NOT EXISTS idx_rooms_tenant ON rooms(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_appointments_tenant ON appointments(tenant_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_appointments_professional ON appointments(tenant_id, professional_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_appointments_room ON appointments(tenant_id, room_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(tenant_id, patient_id, start_at);
    CREATE INDEX IF NOT EXISTS idx_clinical_forms_tenant ON clinical_forms(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_clinical_fields_form ON clinical_form_fields(tenant_id, form_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_clinical_responses_appt ON clinical_form_responses(tenant_id, appointment_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_clinical_responses_patient ON clinical_form_responses(tenant_id, patient_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_attachments_patient ON attachments(tenant_id, patient_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_attachments_appt ON attachments(tenant_id, appointment_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_receivables_tenant ON receivables(tenant_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_receivables_status ON receivables(tenant_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_receivables_received ON receivables(tenant_id, received_at);
    CREATE UNIQUE INDEX IF NOT EXISTS uniq_receivable_appointment ON receivables(tenant_id, appointment_id);
    CREATE INDEX IF NOT EXISTS idx_audit_tenant ON audit_events(tenant_id, created_at);
  `)

  try {
    db.exec('ALTER TABLE appointments ADD COLUMN cancel_reason TEXT;')
  } catch {
  }

  try {
    db.exec('ALTER TABLE services ADD COLUMN group_name TEXT;')
  } catch {
  }
  try {
    db.exec('ALTER TABLE services ADD COLUMN plan_kind TEXT;')
  } catch {
  }
  try {
    db.exec('ALTER TABLE services ADD COLUMN frequency_per_week INTEGER;')
  } catch {
  }
  try {
    db.exec('ALTER TABLE services ADD COLUMN billing_period TEXT;')
  } catch {
  }
  try {
    db.exec('ALTER TABLE services ADD COLUMN sessions_count INTEGER;')
  } catch {
  }
}

async function persist(db: Database): Promise<void> {
  const data = db.export()
  await fs.writeFile(dbFilePath, Buffer.from(data))
}

type Row = Record<string, unknown>

function stmtToRows(db: Database, sql: string, params: unknown[] = []): Row[] {
  const stmt = db.prepare(sql)
  stmt.bind(params as any)
  const rows: Row[] = []
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as Row)
  }
  stmt.free()
  return rows
}

export async function dbQuery<T extends Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await loadDb()
  return (await enqueue(async () => stmtToRows(db, sql, params))) as T[]
}

export async function dbExec(sql: string): Promise<void> {
  const db = await loadDb()
  await enqueue(async () => {
    db.exec(sql)
    await persist(db)
  })
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  const db = await loadDb()
  await enqueue(async () => {
    db.run(sql, params as any)
    await persist(db)
  })
}

export async function dbScalarNumber(sql: string, params: unknown[] = []): Promise<number> {
  const rows = await dbQuery<{ value: number }>(sql, params)
  const v = rows[0]?.value
  return typeof v === 'number' ? v : Number(v ?? 0)
}

export async function auditEvent(input: {
  id: string
  tenantId: string
  actorUserId?: string
  action: string
  entityType: string
  entityId: string
  metadata?: unknown
}): Promise<void> {
  await dbRun(
    `INSERT INTO audit_events (id, tenant_id, actor_user_id, action, entity_type, entity_id, created_at, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      input.id,
      input.tenantId,
      input.actorUserId ?? null,
      input.action,
      input.entityType,
      input.entityId,
      nowIso(),
      input.metadata ? JSON.stringify(input.metadata) : null,
    ],
  )
}

function enqueue<T>(fn: () => Promise<T> | T): Promise<T> {
  const run = opQueue.then(() => fn()) as Promise<T>
  opQueue = run.catch(() => undefined)
  return run
}
