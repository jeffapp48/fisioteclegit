import { apiFetch } from '@/services/api'

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'done' | 'no_show' | 'cancelled'

export type AppointmentListItem = {
  id: string
  patientId: string
  professionalId: string
  serviceId: string
  roomId?: string
  startAt: string
  endAt: string
  status: AppointmentStatus
  priceCents?: number
  notes?: string
  cancelReason?: string
  createdAt: string
  patientName: string
  professionalName: string
  serviceName: string
  roomName?: string
}

export async function getAppointment(appointmentId: string): Promise<AppointmentListItem> {
  return apiFetch<AppointmentListItem>(`/api/appointments/${appointmentId}`, { method: 'GET' })
}

export async function listAppointments(input: {
  start: string
  end: string
  professionalId?: string
  roomId?: string
  limit?: number
  offset?: number
}): Promise<AppointmentListItem[]> {
  const qs = new URLSearchParams({ start: input.start, end: input.end })
  if (input.professionalId) qs.set('professionalId', input.professionalId)
  if (input.roomId) qs.set('roomId', input.roomId)
  if (typeof input.limit === 'number') qs.set('limit', String(input.limit))
  if (typeof input.offset === 'number') qs.set('offset', String(input.offset))
  const data = await apiFetch<{ items: AppointmentListItem[] }>(`/api/appointments?${qs.toString()}`, { method: 'GET' })
  return data.items
}

export async function createAppointment(input: {
  patientId: string
  professionalId: string
  serviceId: string
  roomId?: string
  startAt: string
  endAt?: string
  priceCents?: number
  notes?: string
  cancelReason?: string
}): Promise<{
  id: string
  patientId: string
  professionalId: string
  serviceId: string
  roomId?: string
  startAt: string
  endAt: string
  status: AppointmentStatus
  priceCents?: number
  notes?: string
  cancelReason?: string
  createdAt: string
}> {
  return apiFetch('/api/appointments', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchAppointment(
  appointmentId: string,
  input: {
    patientId?: string
    professionalId?: string
    serviceId?: string
    roomId?: string | null
    startAt?: string
    endAt?: string
    status?: AppointmentStatus
    priceCents?: number | null
    notes?: string | null
    cancelReason?: string | null
  },
): Promise<void> {
  return apiFetch<void>(`/api/appointments/${appointmentId}`, { method: 'PATCH', body: JSON.stringify(input) })
}
