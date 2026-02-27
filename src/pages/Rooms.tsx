import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { createRoom, listRooms, patchRoom, type RoomListItem } from '@/services/rooms'
import { useAuthStore } from '@/stores/authStore'

export default function RoomsPage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor'

  const [items, setItems] = useState<RoomListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [capacity, setCapacity] = useState<number>(1)
  const [creating, setCreating] = useState(false)

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const r = await listRooms()
      setItems(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar salas')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [])

  const activeCount = useMemo(() => items.filter((i) => i.isActive).length, [items])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Salas</div>
          <div className="text-sm text-zinc-400">{activeCount} ativas</div>
        </div>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      {!canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para criar/editar salas.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Cadastrar sala</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                await createRoom({ name, capacityPerSlot: capacity })
                setName('')
                setCapacity(1)
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao cadastrar sala')
              } finally {
                setCreating(false)
              }
            }}
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              placeholder="Nome da sala"
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              type="number"
              min={1}
              max={50}
              placeholder="Capacidade por horário"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? 'Salvando…' : 'Salvar'}
            </button>
          </form>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
        <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
          <div className="col-span-8">Nome</div>
          <div className="col-span-2">Capacidade</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1 text-right">Ações</div>
        </div>
        <div className="divide-y divide-zinc-900">
          {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
          {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhuma sala.</div>}
          {!loading &&
            items.map((r) => (
              <div key={r.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                <div className="col-span-8 truncate text-zinc-100">{r.name}</div>
                <div className="col-span-2 text-zinc-300">{r.capacityPerSlot}</div>
                <div className="col-span-1">
                  <span className={r.isActive ? 'text-emerald-300' : 'text-zinc-500'}>{r.isActive ? 'ativa' : 'inativa'}</span>
                </div>
                <div className="col-span-1 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        await patchRoom(r.id, { isActive: !r.isActive })
                        await reload()
                      }}
                      className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                    >
                      {r.isActive ? 'Desativar' : 'Ativar'}
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>
    </Shell>
  )
}

