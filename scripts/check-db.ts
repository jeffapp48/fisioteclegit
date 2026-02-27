import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config()

const { Pool } = pg

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? process.env.SUPABASE_DB_URL ?? process.env.POSTGRES_URL
  if (!url) {
    throw new Error('DATABASE_URL não está definido no .env')
  }

  const ssl = !/localhost|127\.0\.0\.1/i.test(url) ? { rejectUnauthorized: false } : undefined
  const pool = new Pool({ connectionString: url, ssl })
  try {
    const r = await pool.query('select 1 as ok')
    if (r.rows?.[0]?.ok !== 1) throw new Error('Teste de query falhou')
    console.log('Conexão com Postgres OK')
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`Falha ao conectar no Postgres: ${message}`)
  process.exit(1)
})

