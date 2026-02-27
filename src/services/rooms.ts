import { apiFetch } from '@/services/api'

export type RoomListItem = {
  id: string
  name: string
  capacityPerSlot: number
  isActive: boolean
  createdAt: string
}

export async function listRooms(): Promise<RoomListItem[]> {
  return apiFetch<RoomListItem[]>('/api/rooms', { method: 'GET' })
}

export async function createRoom(input: { name: string; capacityPerSlot: number }): Promise<RoomListItem> {
  return apiFetch<RoomListItem>('/api/rooms', { method: 'POST', body: JSON.stringify(input) })
}

export async function patchRoom(
  roomId: string,
  input: { name?: string; capacityPerSlot?: number; isActive?: boolean },
): Promise<void> {
  return apiFetch<void>(`/api/rooms/${roomId}`, { method: 'PATCH', body: JSON.stringify(input) })
}

