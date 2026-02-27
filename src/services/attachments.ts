import { apiFetch } from '@/services/api'
import { useAuthStore } from '@/stores/authStore'

export type AttachmentListItem = {
  id: string
  patientId: string
  appointmentId?: string
  uploaderUserId: string
  filename: string
  mimeType: string
  sizeBytes: number
  sha256: string
  createdAt: string
}

export async function listAttachments(input: { patientId?: string; appointmentId?: string }): Promise<AttachmentListItem[]> {
  const qs = new URLSearchParams()
  if (input.patientId) qs.set('patientId', input.patientId)
  if (input.appointmentId) qs.set('appointmentId', input.appointmentId)
  const data = await apiFetch<{ items: AttachmentListItem[] }>(`/api/attachments?${qs.toString()}`, { method: 'GET' })
  return data.items
}

export async function uploadAttachment(input: {
  patientId?: string
  appointmentId?: string
  filename: string
  mimeType: string
  dataBase64: string
}): Promise<AttachmentListItem> {
  return apiFetch<AttachmentListItem>('/api/attachments', { method: 'POST', body: JSON.stringify(input) })
}

export async function downloadAttachment(attachmentId: string): Promise<{ blob: Blob; filename: string; mimeType: string }>
{
  const token = useAuthStore.getState().token
  const res = await fetch(`/api/attachments/${attachmentId}/download`, {
    method: 'GET',
    headers: token ? { authorization: `Bearer ${token}` } : undefined,
  })
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as any
    const message = json?.error?.message || `Erro HTTP ${res.status}`
    throw new Error(message)
  }
  const blob = await res.blob()
  const contentType = res.headers.get('content-type') || 'application/octet-stream'
  const disp = res.headers.get('content-disposition') || ''
  const match = /filename\s*=\s*"?([^";]+)"?/i.exec(disp)
  const filename = match?.[1] || `anexo-${attachmentId}`
  return { blob, filename, mimeType: contentType }
}
