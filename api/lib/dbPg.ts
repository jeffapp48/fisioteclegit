import pg from 'pg'

const { Pool } = pg

type Row = Record<string, unknown>

function getDbUrl(): string {
  const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL ?? process.env.POSTGRES_URL
  if (!url || url.trim().length === 0) throw new Error('Missing env var: DATABASE_URL')
  return url
}

function shouldUseSsl(connectionString: string): boolean {
  return !/localhost|127\.0\.0\.1/i.test(connectionString)
}

let pool: InstanceType<typeof Pool> | null = null

function getPool(): InstanceType<typeof Pool> {
  if (pool) return pool
  const connectionString = getDbUrl()
  pool = new Pool({
    connectionString,
    ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
  })
  return pool
}

function toPgSql(sql: string): string {
  let out = ''
  let paramIndex = 1
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i]
    if (ch === "'" && !inDouble) {
      if (inSingle && sql[i + 1] === "'") {
        out += "''"
        i++
        continue
      }
      inSingle = !inSingle
      out += ch
      continue
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble
      out += ch
      continue
    }
    if (ch === '?' && !inSingle && !inDouble) {
      out += `$${paramIndex++}`
      continue
    }
    out += ch
  }
  return out
}

export async function dbQuery<T extends Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await getPool().query(toPgSql(sql), params)
  return r.rows as T[]
}

export async function dbExec(sql: string): Promise<void> {
  await getPool().query(sql)
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  await getPool().query(toPgSql(sql), params)
}

export async function dbScalarNumber(sql: string, params: unknown[] = []): Promise<number> {
  const rows = await dbQuery<{ value: number }>(sql, params)
  const v = rows[0]?.value
  return typeof v === 'number' ? v : Number(v ?? 0)
}

function nowIso(): string {
  return new Date().toISOString()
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

