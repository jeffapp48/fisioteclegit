import { apiFetch } from '@/services/api'

export type ClinicalFieldType = 'text' | 'number' | 'select'

export type ClinicalFormField = {
  id?: string
  key: string
  label: string
  type: ClinicalFieldType
  required: boolean
  options?: string[]
  order: number
}

export type ClinicalFormListItem = {
  id: string
  name: string
  description?: string
  isActive: boolean
  createdAt: string
}

export type ClinicalFormDetail = ClinicalFormListItem & {
  fields: Array<ClinicalFormField & { id: string }>
}

export async function listClinicalForms(): Promise<ClinicalFormListItem[]> {
  return apiFetch<ClinicalFormListItem[]>('/api/clinical/forms', { method: 'GET' })
}

export async function getClinicalForm(formId: string): Promise<ClinicalFormDetail> {
  return apiFetch<ClinicalFormDetail>(`/api/clinical/forms/${formId}`, { method: 'GET' })
}

export async function createClinicalForm(input: {
  name: string
  description?: string
  fields: ClinicalFormField[]
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/api/clinical/forms', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchClinicalForm(
  formId: string,
  input: {
    name?: string
    description?: string | null
    isActive?: boolean
    fields?: ClinicalFormField[]
  },
): Promise<void> {
  return apiFetch<void>(`/api/clinical/forms/${formId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

