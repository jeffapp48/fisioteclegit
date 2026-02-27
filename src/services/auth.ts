import { apiFetch } from '@/services/api'
import type { SessionUser } from '@/stores/authStore'

export async function getBootstrapStatus(): Promise<{ hasTenant: boolean }> {
  return apiFetch<{ hasTenant: boolean }>('/api/auth/bootstrap', { method: 'GET' })
}

export async function setupTenant(input: {
  tenantName: string
  adminEmail: string
  adminPassword: string
}): Promise<{ token: string; user: SessionUser; tenant: { id: string; name: string } }>
{
  return apiFetch('/api/auth/setup', { method: 'POST', body: JSON.stringify(input) })
}

export async function login(input: {
  email: string
  password: string
}): Promise<{ token: string; user: SessionUser; tenant: { id: string; name: string } | null }>
{
  return apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(input) })
}

export async function me(): Promise<SessionUser> {
  return apiFetch('/api/auth/me', { method: 'GET' })
}

