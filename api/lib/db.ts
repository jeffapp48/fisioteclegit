type Row = Record<string, unknown>

type DbApi = {
  dbQuery: <T extends Row>(sql: string, params?: unknown[]) => Promise<T[]>
  dbExec: (sql: string) => Promise<void>
  dbRun: (sql: string, params?: unknown[]) => Promise<void>
  dbScalarNumber: (sql: string, params?: unknown[]) => Promise<number>
  auditEvent: (input: {
    id: string
    tenantId: string
    actorUserId?: string
    action: string
    entityType: string
    entityId: string
    metadata?: unknown
  }) => Promise<void>
}

let implPromise: Promise<DbApi> | null = null

async function getImpl(): Promise<DbApi> {
  if (implPromise) return implPromise
  implPromise = (async () => {
    const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL ?? process.env.POSTGRES_URL
    if (url && url.trim().length > 0) {
      return (await import('./dbPg.js')) as unknown as DbApi
    }
    return (await import('./dbSqlite.js')) as unknown as DbApi
  })()
  return implPromise
}

export async function dbQuery<T extends Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const impl = await getImpl()
  return impl.dbQuery<T>(sql, params)
}

export async function dbExec(sql: string): Promise<void> {
  const impl = await getImpl()
  await impl.dbExec(sql)
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  const impl = await getImpl()
  await impl.dbRun(sql, params)
}

export async function dbScalarNumber(sql: string, params: unknown[] = []): Promise<number> {
  const impl = await getImpl()
  return impl.dbScalarNumber(sql, params)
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
  const impl = await getImpl()
  await impl.auditEvent(input)
}
