export function formatBrlFromCents(cents: number): string {
  const value = (Number(cents) || 0) / 100
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export function parseBrlToCents(input: string): number {
  const raw = (input ?? '').trim()
  if (!raw) return 0

  const cleaned = raw
    .replace(/\s/g, '')
    .replace(/^R\$/i, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^0-9.\-]/g, '')

  const n = Number.parseFloat(cleaned)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.round(n * 100))
}

