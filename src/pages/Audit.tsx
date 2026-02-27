import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { listAuditEvents, type AuditEventItem } from '@/services/audit'
import { useAuthStore } from '@/stores/authStore'

function toInputDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function dateFromInput(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v))
  return new Date(y, (m ?? 1) - 1, d ?? 1, 0, 0, 0, 0)
}

function startOfDayIso(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0))
  return d.toISOString()
}

function addDaysIso(iso: string, days: number): string {
  const ms = Date.parse(iso)
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString()
}

export default function AuditPage() {
  const user = useAuthStore((s) => s.user)
  const canView = user?.role === 'admin' || user?.role === 'gestor'

  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return toInputDate(d)
  })
  const [endDate, setEndDate] = useState(() => toInputDate(new Date()))
  const [action, setAction] = useState('')
  const [entityType, setEntityType] = useState('')
  const [actorUserId, setActorUserId] = useState('')
  const [limit, setLimit] = useState(100)
  const [offset, setOffset] = useState(0)

  const [data, setData] = useState<{ total: number; items: AuditEventItem[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const range = useMemo(() => {
    const start = startOfDayIso(dateFromInput(startDate))
    const endExclusive = addDaysIso(startOfDayIso(dateFromInput(endDate)), 1)
    return { start, end: endExclusive }
  }, [startDate, endDate])

  const reload = async (nextOffset?: number) => {
    if (!canView) return
    setError(null)
    setLoading(true)
    try {
      const o = typeof nextOffset === 'number' ? nextOffset : offset
      const r = await listAuditEvents({
        start: range.start,
        end: range.end,
        action: action.trim() || undefined,
        entityType: entityType.trim() || undefined,
        actorUserId: actorUserId.trim() || undefined,
        limit,
        offset: o,
      })
      setData({ total: r.total, items: r.items })
      setOffset(o)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar auditoria')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload(0)
  }, [range.start, range.end, limit, canView])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Auditoria</div>
          <div className="text-sm text-zinc-400">Eventos sensíveis por período</div>
        </div>
        <button
          type="button"
          onClick={() => reload(0)}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      {!canView && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para acessar auditoria.
        </div>
      )}

      {canView && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Filtros</div>
          <div className="mt-3 grid gap-3 md:grid-cols-5">
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Início</div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Fim</div>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Ação</div>
              <input
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="ex.: appointment.created"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Entidade</div>
              <input
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                placeholder="ex.: appointment"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Usuário (ID)</div>
              <input
                value={actorUserId}
                onChange={(e) => setActorUserId(e.target.value)}
                placeholder="actorUserId"
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <span className="text-xs text-zinc-400">Limite</span>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-sm outline-none"
                >
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={200}>200</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => reload(0)}
                className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
              >
                Aplicar
              </button>
            </div>
            <div className="text-xs text-zinc-500">Total: {data?.total ?? '—'}</div>
          </div>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      {canView && (
        <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
            <div className="col-span-3">Quando</div>
            <div className="col-span-3">Quem</div>
            <div className="col-span-2">Ação</div>
            <div className="col-span-2">Entidade</div>
            <div className="col-span-2">Metadata</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
            {!loading && (data?.items.length ?? 0) === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Sem eventos.</div>}
            {!loading &&
              data?.items.map((e) => (
                <div key={e.id} className="grid grid-cols-12 gap-2 px-4 py-3 text-sm">
                  <div className="col-span-3 text-zinc-200">{new Date(e.createdAt).toLocaleString()}</div>
                  <div className="col-span-3 truncate text-zinc-300">
                    <div className="truncate">{e.actorEmail || e.actorUserId || 'sistema'}</div>
                    <div className="mt-0.5 text-xs text-zinc-500">{e.actorRole || '—'}</div>
                  </div>
                  <div className="col-span-2 truncate text-zinc-300">{e.action}</div>
                  <div className="col-span-2 truncate text-zinc-300">
                    {e.entityType} · {e.entityId}
                  </div>
                  <div className="col-span-2">
                    {e.metadata ? (
                      <details className="text-xs text-zinc-300">
                        <summary className="cursor-pointer">ver</summary>
                        <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-xs text-zinc-200">
                          {JSON.stringify(e.metadata, null, 2)}
                        </pre>
                      </details>
                    ) : (
                      <div className="text-xs text-zinc-500">—</div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {canView && data && (
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => reload(Math.max(0, offset - limit))}
            disabled={offset === 0}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900 disabled:opacity-60"
          >
            Anterior
          </button>
          <div className="text-sm text-zinc-400">
            Página {Math.floor(offset / limit) + 1} / {Math.max(1, Math.ceil(data.total / limit))}
          </div>
          <button
            type="button"
            onClick={() => reload(offset + limit)}
            disabled={offset + limit >= data.total}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900 disabled:opacity-60"
          >
            Próxima
          </button>
        </div>
      )}
    </Shell>
  )
}
