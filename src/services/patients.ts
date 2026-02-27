import { apiFetch } from '@/services/api'

export type PatientListItem = {
  id: string
  fullName: string
  birthDate?: string
  cpf?: string
  cep?: string
  addressLine?: string
  addressNumber?: string
  addressComplement?: string
  neighborhood?: string
  city?: string
  state?: string
  email?: string
  phone?: string
  whatsapp?: string
  preferredPaymentMethod?: string
  notes?: string
  isActive: boolean
  createdAt: string
}

export async function getPatient(patientId: string): Promise<PatientListItem> {
  return apiFetch<PatientListItem>(`/api/patients/${patientId}`, { method: 'GET' })
}

export async function listPatients(input?: {
  q?: string
  limit?: number
  offset?: number
  onlyActive?: boolean
}): Promise<{ total: number; limit: number; offset: number; items: PatientListItem[] }> {
  const qs = new URLSearchParams()
  if (input?.q) qs.set('q', input.q)
  if (typeof input?.limit === 'number') qs.set('limit', String(input.limit))
  if (typeof input?.offset === 'number') qs.set('offset', String(input.offset))
  if (typeof input?.onlyActive === 'boolean') qs.set('onlyActive', String(input.onlyActive))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiFetch<{ total: number; limit: number; offset: number; items: PatientListItem[] }>(`/api/patients${suffix}`, { method: 'GET' })
}

export async function createPatient(input: {
  fullName: string
  birthDate?: string
  cpf?: string
  cep?: string
  addressLine?: string
  addressNumber?: string
  addressComplement?: string
  neighborhood?: string
  city?: string
  state?: string
  email?: string
  phone?: string
  whatsapp?: string
  preferredPaymentMethod?: string
  notes?: string
}): Promise<PatientListItem> {
  return apiFetch<PatientListItem>('/api/patients', { method: 'POST', body: JSON.stringify(input) })
}

export type PatientAppointmentListItem = {
  id: string
  patientId: string
  professionalId: string
  serviceId: string
  roomId?: string
  startAt: string
  endAt: string
  status: string
  priceCents?: number
  notes?: string
  createdAt: string
  professionalName: string
  serviceName: string
  roomName?: string
}

export async function listPatientAppointments(
  patientId: string,
  input?: { start?: string; end?: string; limit?: number; offset?: number },
): Promise<PatientAppointmentListItem[]> {
  const qs = new URLSearchParams()
  if (input?.start) qs.set('start', input.start)
  if (input?.end) qs.set('end', input.end)
  if (typeof input?.limit === 'number') qs.set('limit', String(input.limit))
  if (typeof input?.offset === 'number') qs.set('offset', String(input.offset))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const data = await apiFetch<{ items: PatientAppointmentListItem[] }>(`/api/patients/${patientId}/appointments${suffix}`, { method: 'GET' })
  return data.items
}

export async function patchPatient(
  patientId: string,
  input: {
    fullName?: string
    birthDate?: string | null
    cpf?: string | null
    cep?: string | null
    addressLine?: string | null
    addressNumber?: string | null
    addressComplement?: string | null
    neighborhood?: string | null
    city?: string | null
    state?: string | null
    email?: string | null
    phone?: string | null
    whatsapp?: string | null
    preferredPaymentMethod?: string | null
    notes?: string | null
    isActive?: boolean
  },
): Promise<void> {
  return apiFetch<void>(`/api/patients/${patientId}`, { method: 'PATCH', body: JSON.stringify(input) })
}
