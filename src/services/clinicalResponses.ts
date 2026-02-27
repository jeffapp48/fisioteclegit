import { apiFetch } from '@/services/api'

export type ClinicalResponseStatus = 'draft' | 'final'

export type ClinicalResponseListItem = {
  id: string
  formId: string
  formName: string
  appointmentId: string
  patientId: string
  authorUserId: string
  status: ClinicalResponseStatus
  answers: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export async function listClinicalResponses(input: { appointmentId?: string; patientId?: string }): Promise<ClinicalResponseListItem[]> {
  const qs = new URLSearchParams()
  if (input.appointmentId) qs.set('appointmentId', input.appointmentId)
  if (input.patientId) qs.set('patientId', input.patientId)
  const data = await apiFetch<{ items: ClinicalResponseListItem[] }>(`/api/clinical/responses?${qs.toString()}`, { method: 'GET' })
  return data.items
}

export async function createClinicalResponse(input: {
  formId: string
  appointmentId: string
  patientId: string
  status?: ClinicalResponseStatus
  answers?: Record<string, unknown>
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/api/clinical/responses', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchClinicalResponse(
  responseId: string,
  input: { status?: ClinicalResponseStatus; answers?: Record<string, unknown> },
): Promise<void> {
  return apiFetch<void>(`/api/clinical/responses/${responseId}`, { method: 'PATCH', body: JSON.stringify(input) })
}
