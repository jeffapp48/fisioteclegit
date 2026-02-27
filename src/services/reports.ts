import { apiFetch } from '@/services/api'

export type ReportAppointmentsByProfessional = {
  professionalId: string
  professionalName: string
  totalsByStatus: Record<string, number>
  total: number
}

export async function getAppointmentsReport(input: { start: string; end: string; professionalId?: string }): Promise<{
  start: string
  end: string
  overall: { total: number; totalsByStatus: Record<string, number> }
  byProfessional: ReportAppointmentsByProfessional[]
}> {
  const qs = new URLSearchParams({ start: input.start, end: input.end })
  if (input.professionalId) qs.set('professionalId', input.professionalId)
  return apiFetch(`/api/reports/appointments?${qs.toString()}`, { method: 'GET' })
}

export async function getNoShowReport(input: { start: string; end: string; professionalId?: string }): Promise<{
  start: string
  end: string
  overall: { total: number; noShow: number; cancelled: number; noShowRate: number; cancelRate: number }
  byProfessional: Array<{
    professionalId: string
    professionalName: string
    total: number
    noShow: number
    cancelled: number
    noShowRate: number
    cancelRate: number
  }>
}> {
  const qs = new URLSearchParams({ start: input.start, end: input.end })
  if (input.professionalId) qs.set('professionalId', input.professionalId)
  return apiFetch(`/api/reports/no-shows?${qs.toString()}`, { method: 'GET' })
}

