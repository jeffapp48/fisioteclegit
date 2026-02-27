import { create } from 'zustand'

export type SessionUser = {
  id: string
  tenantId: string
  email: string
  role: 'admin' | 'gestor' | 'recepcao' | 'profissional'
}

type AuthState = {
  token: string | null
  user: SessionUser | null
  tenant: { id: string; name: string } | null
  setSession: (input: { token: string; user: SessionUser; tenant: { id: string; name: string } | null }) => void
  clear: () => void
}

const TOKEN_KEY = 'fisiotecle.token'
const USER_KEY = 'fisiotecle.user'
const TENANT_KEY = 'fisiotecle.tenant'

function readJson<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : null
  } catch {
    return null
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null,
  user: typeof window !== 'undefined' ? readJson<SessionUser>(USER_KEY) : null,
  tenant: typeof window !== 'undefined' ? readJson<{ id: string; name: string }>(TENANT_KEY) : null,
  setSession: ({ token, user, tenant }) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
    if (tenant) localStorage.setItem(TENANT_KEY, JSON.stringify(tenant))
    else localStorage.removeItem(TENANT_KEY)
    set({ token, user, tenant })
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(TENANT_KEY)
    set({ token: null, user: null, tenant: null })
  },
}))

