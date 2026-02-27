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

    const created = await jsonFetch<{ id: string }>(`${base}/api/services`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ groupName: 'Pilates', name: 'Teste excluir', planKind: 'single', basePriceCents: 1000 }),
    })

    await jsonFetch(`${base}/api/services/${created.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } })

    const services = await jsonFetch<Array<{ id: string }>>(`${base}/api/services`, {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
    })
    if (services.some((s) => s.id === created.id)) throw new Error('Serviço ainda existe após DELETE')

    console.log('Smoke OK: delete service')
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`Smoke FAIL: ${message}`)
  process.exit(1)
})

