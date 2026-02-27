import { apiFetch } from '@/services/api'

export type ReceivableStatus = 'pending' | 'paid' | 'reversed'

export type ReceivableListItem = {
  id: string
  appointmentId: string
  patientId: string
  patientName: string
  appointmentStartAt: string
  status: ReceivableStatus
  amountCents: number
  paymentMethod: string
  receivedAt?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export async function listReceivables(input: { start: string; end: string; status?: ReceivableStatus }): Promise<{ totalPaidCents: number; items: ReceivableListItem[] }>
{
  const qs = new URLSearchParams({ start: input.start, end: input.end })
  if (input.status) qs.set('status', input.status)
  return apiFetch<{ totalPaidCents: number; items: ReceivableListItem[] }>(`/api/finance/receivables?${qs.toString()}`, { method: 'GET' })
}

export async function createReceivable(input: {
  appointmentId: string
  patientId: string
  status: ReceivableStatus
  amountCents: number
  paymentMethod: string
  receivedAt?: string
  notes?: string
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/api/finance/receivables', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchReceivable(
  receivableId: string,
  input: {
    status?: ReceivableStatus
    amountCents?: number
    paymentMethod?: string
    receivedAt?: string | null
    notes?: string | null
  },
): Promise<void> {
  return apiFetch<void>(`/api/finance/receivables/${receivableId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

