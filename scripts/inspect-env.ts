import fs from 'fs/promises'

function maskKey(raw: string): string {
  return raw.replace(/[^A-Z0-9_]/gi, '?')
}

async function main(): Promise<void> {
  const text = await fs.readFile('.env', 'utf8')
  const lines = text.split(/\r?\n/)
  const out: Array<{ line: number; key?: string; hasValue?: boolean; valueLength?: number }> = []

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(=|:)\s*(.*)$/)
    if (!m) {
      out.push({ line: i + 1 })
      continue
    }
    const key = m[1]
    const value = m[3] ?? ''
    out.push({ line: i + 1, key: maskKey(key), hasValue: value.length > 0, valueLength: value.length })
  }

  console.log(JSON.stringify(out, null, 2))
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(message)
  process.exit(1)
})

