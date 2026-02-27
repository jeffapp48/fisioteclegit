export function parseIsoToISOString(value: string): string {
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) throw new Error('Invalid date')
  return new Date(ms).toISOString()
}

