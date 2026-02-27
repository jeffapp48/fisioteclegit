import crypto from 'crypto'
import app from '../api/app'

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  const json = (await res.json().catch(() => null)) as any
  if (!res.ok || !json?.success) {
    const message = json?.error?.message || `HTTP ${res.status}`
    throw new Error(message)
  }
  return json.data as T
}

async function main(): Promise<void> {
  const server = app.listen(0)
  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : 3001
  const base = `http://localhost:${port}`

  try {
    const tenantName = `Clinica ${crypto.randomUUID().slice(0, 8)}`
    const adminEmail = `admin+${crypto.randomUUID().slice(0, 8)}@exemplo.com`
    const adminPassword = `P@ss-${crypto.randomUUID().slice(0, 12)}`

    const setup = await jsonFetch<{ token: string }>(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tenantName, adminEmail, adminPassword }),
    })

    const token = setup.token
    const authHeaders = { 'content-type': 'application/json', authorization: `Bearer ${token}` }

    await jsonFetch(`${base}/api/services`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        groupName: 'Pilates',
        name: '02x semana mensal',
        planKind: 'recurring',
        frequencyPerWeek: 2,
        billingPeriod: 'mensal',
        defaultDurationMinutes: 50,
        basePriceCents: 37900,
      }),
    })

    await jsonFetch(`${base}/api/services`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        groupName: 'Fisioterapia',
        name: 'Plano 10 sessões',
        planKind: 'package',
        sessionsCount: 10,
        defaultDurationMinutes: 50,
        basePriceCents: 0,
      }),
    })

    const services = await jsonFetch<Array<{ groupName?: string; name: string }>>(`${base}/api/services`, {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
    })
    const hasPilates = services.some((s) => s.groupName === 'Pilates' && s.name === '02x semana mensal')
    const hasPhysio = services.some((s) => s.groupName === 'Fisioterapia' && s.name === 'Plano 10 sessões')
    if (!hasPilates || !hasPhysio) throw new Error('Falha ao validar serviços criados')

    console.log('Smoke OK: planos e subpastas em serviços')
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`Smoke FAIL: ${message}`)
  process.exit(1)
})

