async function main(): Promise<void> {
  const r = await fetch('http://localhost:3001/api/health')
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const body = (await r.json()) as { dbProbe?: string; dbConfigured?: boolean }
  console.log(JSON.stringify(body))
  if (body.dbConfigured !== true) throw new Error('dbConfigured=false (DATABASE_URL não foi carregada)')
  if (body.dbProbe !== 'ok') throw new Error(`dbProbe=${String(body.dbProbe)}`)
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(message)
  process.exit(1)
})
