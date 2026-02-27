export function getEnv(name: string): string | undefined {
  const v = process.env[name]
  return v && v.trim().length > 0 ? v : undefined
}

export function requireEnv(name: string): string {
  const v = getEnv(name)
  if (!v) throw new Error(`Missing env var: ${name}`)
  return v
}

