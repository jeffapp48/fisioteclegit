import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { getAppointmentsReport, getNoShowReport, type ReportAppointmentsByProfessional } from '@/services/reports'
import { listProfessionals, type ProfessionalListItem } from '@/services/professionals'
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

function percent(v: number): string {
  return `${(v * 100).toFixed(1)}%`
}

const statuses = ['scheduled', 'confirmed', 'done', 'no_show', 'cancelled'] as const

export default function ReportsPage() {
  const user = useAuthStore((s) => s.user)
  const canView = user?.role === 'admin' || user?.role === 'gestor'

  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return toInputDate(d)
  })
  const [endDate, setEndDate] = useState(() => toInputDate(new Date()))
  const [professionalId, setProfessionalId] = useState('')

  const [professionals, setProfessionals] = useState<ProfessionalListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [apptReport, setApptReport] = useState<{
    overall: { total: number; totalsByStatus: Record<string, number> }
    byProfessional: ReportAppointmentsByProfessional[]
  } | null>(null)
  const [noShowReport, setNoShowReport] = useState<{
    overall: { total: number; noShow: number; cancelled: number; noShowRate: number; cancelRate: number }
  } | null>(null)

  const range = useMemo(() => {
    const start = startOfDayIso(dateFromInput(startDate))
    const endExclusive = addDaysIso(startOfDayIso(dateFromInput(endDate)), 1)
    return { start, end: endExclusive }
  }, [startDate, endDate])

  const reload = async () => {
    if (!canView) return
    setError(null)
    setLoading(true)
    try {
      const [pr, a, n] = await Promise.all([
        listProfessionals(),
        getAppointmentsReport({ start: range.start, end: range.end, professionalId: professionalId || undefined }),
        getNoShowReport({ start: range.start, end: range.end, professionalId: professionalId || undefined }),
      ])
      setProfessionals(pr)
      setApptReport({ overall: a.overall, byProfessional: a.byProfessional })
      setNoShowReport({ overall: n.overall })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar relatórios')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [range.start, range.end, professionalId, canView])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Relatórios</div>
          <div className="text-sm text-zinc-400">Atendimentos e faltas/cancelamentos</div>
        </div>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      {!canView && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para acessar relatórios.
        </div>
      )}

      {canView && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Filtros</div>
          <div className="mt-3 grid gap-3 md:grid-cols-4">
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
            <label className="block md:col-span-2">
              <div className="text-xs font-medium text-zinc-300">Profissional</div>
              <select
                value={professionalId}
                onChange={(e) => setProfessionalId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              >
                <option value="">Todos</option>
                {professionals.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      {canView && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="text-sm font-semibold">Resumo</div>
            {loading && <div className="mt-2 text-sm text-zinc-400">Carregando…</div>}
            {!loading && apptReport && (
              <div className="mt-2 space-y-1 text-sm text-zinc-200">
                <div>Total: {apptReport.overall.total}</div>
                <div>Realizados: {apptReport.overall.totalsByStatus['done'] ?? 0}</div>
                <div>Confirmados: {apptReport.overall.totalsByStatus['confirmed'] ?? 0}</div>
                <div>Agendados: {apptReport.overall.totalsByStatus['scheduled'] ?? 0}</div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <div className="text-sm font-semibold">Faltas e cancelamentos</div>
            {loading && <div className="mt-2 text-sm text-zinc-400">Carregando…</div>}
            {!loading && noShowReport && (
              <div className="mt-2 space-y-1 text-sm text-zinc-200">
                <div>Faltas: {noShowReport.overall.noShow} ({percent(noShowReport.overall.noShowRate)})</div>
                <div>Cancelados: {noShowReport.overall.cancelled} ({percent(noShowReport.overall.cancelRate)})</div>
                <div>Total: {noShowReport.overall.total}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {canView && (
        <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
            <div className="col-span-4">Profissional</div>
            <div className="col-span-1">Ag.</div>
            <div className="col-span-1">Conf.</div>
            <div className="col-span-1">Real.</div>
            <div className="col-span-1">Falt.</div>
            <div className="col-span-1">Canc.</div>
            <div className="col-span-3 text-right">Total</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
            {!loading && apptReport && apptReport.byProfessional.length === 0 && (
              <div className="px-4 py-6 text-sm text-zinc-400">Sem dados no período.</div>
            )}
            {!loading &&
              apptReport?.byProfessional.map((p) => (
                <div key={p.professionalId} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                  <div className="col-span-4 truncate text-zinc-100">{p.professionalName}</div>
                  {statuses.map((s) => (
                    <div key={s} className="col-span-1 text-zinc-300">
                      {p.totalsByStatus[s] ?? 0}
                    </div>
                  ))}
                  <div className="col-span-3 text-right text-zinc-200">{p.total}</div>
                </div>
              ))}
          </div>
        </div>
      )}
    </Shell>
  )
}
