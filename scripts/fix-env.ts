import fs from 'fs/promises'

async function main(): Promise<void> {
  const path = '.env'
  const text = await fs.readFile(path, 'utf8')
  const lines = text.split(/\r?\n/)
  let changed = false

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (raw.startsWith('DATABASE_URL=') || raw.trim().startsWith('#')) continue

    if (raw.startsWith('DATABASE_URLpostgresql://')) {
      lines[i] = raw.replace('DATABASE_URLpostgresql://', 'DATABASE_URL=postgresql://')
      changed = true
      continue
    }
    if (raw.startsWith('DATABASE_URLpostgres://')) {
      lines[i] = raw.replace('DATABASE_URLpostgres://', 'DATABASE_URL=postgres://')
      changed = true
      continue
    }
  }

  if (!changed) {
    console.log('Nenhuma correção automática aplicada.')
    return
  }

  await fs.writeFile(path, lines.join('\n'), 'utf8')
  console.log('Arquivo .env corrigido.')
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(message)
  process.exit(1)
})

