import { apiFetch } from '@/services/api'

export type ServiceListItem = {
  id: string
  groupName?: string
  name: string
  planKind?: 'recurring' | 'package' | 'single'
  frequencyPerWeek?: number
  billingPeriod?: 'mensal' | 'trimestral' | 'semestral' | 'anual'
  sessionsCount?: number
  defaultDurationMinutes?: number
  basePriceCents?: number
  isActive: boolean
  createdAt: string
}

export async function listServices(): Promise<ServiceListItem[]> {
  return apiFetch<ServiceListItem[]>('/api/services', { method: 'GET' })
}

export async function createService(input: {
  groupName?: string
  name: string
  planKind?: 'recurring' | 'package' | 'single'
  frequencyPerWeek?: number
  billingPeriod?: 'mensal' | 'trimestral' | 'semestral' | 'anual'
  sessionsCount?: number
  defaultDurationMinutes?: number
  basePriceCents?: number
}): Promise<ServiceListItem> {
  return apiFetch<ServiceListItem>('/api/services', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchService(
  serviceId: string,
  input: {
    groupName?: string | null
    name?: string
    planKind?: 'recurring' | 'package' | 'single' | null
    frequencyPerWeek?: number | null
    billingPeriod?: 'mensal' | 'trimestral' | 'semestral' | 'anual' | null
    sessionsCount?: number | null
    defaultDurationMinutes?: number | null
    basePriceCents?: number | null
    isActive?: boolean
  },
): Promise<void> {
  return apiFetch<void>(`/api/services/${serviceId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export async function deleteService(serviceId: string): Promise<{ deleted: boolean; deactivated?: boolean }> {
  return apiFetch<{ deleted: boolean; deactivated?: boolean }>(`/api/services/${serviceId}`, { method: 'DELETE' })
}

export function formatServiceName(s: Pick<ServiceListItem, 'name' | 'groupName'>): string {
  return s.groupName ? `${s.groupName} — ${s.name}` : s.name
}
