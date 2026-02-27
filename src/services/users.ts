import { apiFetch } from '@/services/api'

export type UserListItem = {
  id: string
  email: string
  role: 'admin' | 'gestor' | 'recepcao' | 'profissional'
  isActive: boolean
  createdAt: string
}

export async function listUsers(): Promise<UserListItem[]> {
  return apiFetch('/api/users', { method: 'GET' })
}

export async function createUser(input: {
  email: string
  password: string
  role: UserListItem['role']
}): Promise<UserListItem> {
  return apiFetch('/api/users', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchUser(userId: string, input: { role?: UserListItem['role']; isActive?: boolean }): Promise<void> {
  await apiFetch(`/api/users/${userId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

