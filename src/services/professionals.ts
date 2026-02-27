import { apiFetch } from '@/services/api'

export type ProfessionalListItem = {
  id: string
  fullName: string
  cpf?: string
  professionalRegistry?: string
  phone?: string
  whatsapp?: string
  email?: string
  specialties: string[]
  isActive: boolean
  createdAt: string
}

export async function listProfessionals(): Promise<ProfessionalListItem[]> {
  return apiFetch<ProfessionalListItem[]>('/api/professionals', { method: 'GET' })
}

export async function createProfessional(input: {
  fullName: string
  cpf?: string
  professionalRegistry?: string
  phone?: string
  whatsapp?: string
  email?: string
  specialties?: string[]
}): Promise<ProfessionalListItem> {
  return apiFetch<ProfessionalListItem>('/api/professionals', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchProfessional(
  professionalId: string,
  input: {
    fullName?: string
    cpf?: string | null
    professionalRegistry?: string | null
    phone?: string | null
    whatsapp?: string | null
    email?: string | null
    specialties?: string[] | null
    isActive?: boolean
  },
): Promise<void> {
  return apiFetch<void>(`/api/professionals/${professionalId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

