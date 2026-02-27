import fs from 'fs/promises'

async function main(): Promise<void> {
  const text = await fs.readFile('.env', 'utf8')
  if (text.includes('\u0000')) {
    console.log('Seu arquivo .env parece estar em UTF-16. Salve como UTF-8 (sem BOM) e tente de novo.')
    process.exit(1)
  }
  const lines = text.split(/\r?\n/)

  const exact = lines.findIndex((l) => l.startsWith('DATABASE_URL='))
  const leadingSpace = lines.findIndex((l) => /^\s+DATABASE_URL\s*=/.test(l))
  const spacedAroundEq = lines.findIndex((l) => /^DATABASE_URL\s*=/.test(l))
  const generic = lines.findIndex((l) => /^\s*DATABASE_URL\s*=/.test(l))
  const colon = lines.findIndex((l) => /^\s*DATABASE_URL\s*:/.test(l))

  if (exact === -1 && generic === -1 && colon === -1) {
    console.log('Não encontrei uma linha DATABASE_URL= no arquivo .env (verifique se o nome está correto)')
    process.exit(1)
  }
  if (colon !== -1) {
    console.log('Sua linha DATABASE_URL está com ":". Use "DATABASE_URL=..." (com igual)')
    process.exit(1)
  }
  if (exact === -1 && leadingSpace !== -1) {
    console.log('Sua linha DATABASE_URL tem espaço antes do nome. Remova o espaço inicial.')
    process.exit(1)
  }
  if (exact === -1 && spacedAroundEq !== -1) {
    console.log('Sua linha DATABASE_URL tem espaço antes do "=". Use exatamente "DATABASE_URL=..." (sem espaços).')
    process.exit(1)
  }
  if (exact === -1 && generic !== -1) {
    console.log('Ajuste a linha para ficar exatamente "DATABASE_URL=..." (sem espaços)')
    process.exit(1)
  }

  const jwt = lines.findIndex((l) => l.startsWith('JWT_SECRET='))
  if (jwt === -1) {
    console.log('Não encontrei uma linha JWT_SECRET= no arquivo .env')
    process.exit(1)
  }

  const dbLine = lines[exact]
  const value = dbLine.slice('DATABASE_URL='.length).trim()
  if (!value) {
    console.log('DATABASE_URL está vazio no .env')
    process.exit(1)
  }
  if (value.includes('[YOUR-PASSWORD]')) {
    console.log('DATABASE_URL ainda contém [YOUR-PASSWORD]. Substitua pela senha real.')
    process.exit(1)
  }

  console.log('Formato do .env OK (DATABASE_URL e JWT_SECRET encontrados)')
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(message)
  process.exit(1)
})
