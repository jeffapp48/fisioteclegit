import { apiFetch } from '@/services/api'

export type AuditEventItem = {
  id: string
  actorUserId?: string
  actorEmail?: string
  actorRole?: string
  action: string
  entityType: string
  entityId: string
  createdAt: string
  metadata?: unknown
}

export async function listAuditEvents(input: {
  start: string
  end: string
  action?: string
  entityType?: string
  actorUserId?: string
  limit?: number
  offset?: number
}): Promise<{ total: number; limit: number; offset: number; items: AuditEventItem[] }> {
  const qs = new URLSearchParams({ start: input.start, end: input.end })
  if (input.action) qs.set('action', input.action)
  if (input.entityType) qs.set('entityType', input.entityType)
  if (input.actorUserId) qs.set('actorUserId', input.actorUserId)
  if (typeof input.limit === 'number') qs.set('limit', String(input.limit))
  if (typeof input.offset === 'number') qs.set('offset', String(input.offset))
  return apiFetch(`/api/audit/events?${qs.toString()}`, { method: 'GET' })
}

