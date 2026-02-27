import { useAuthStore } from '@/stores/authStore'

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useAuthStore.getState().token
  const headers = new Headers(init?.headers)
  headers.set('content-type', 'application/json')
  if (token) headers.set('authorization', `Bearer ${token}`)

  const res = await fetch(path, { ...init, headers })
  const json = (await res.json().catch(() => null)) as any
  if (!res.ok || !json?.success) {
    const message = json?.error?.message || `Erro HTTP ${res.status}`
    throw new Error(message)
  }
  return json.data as T
}

