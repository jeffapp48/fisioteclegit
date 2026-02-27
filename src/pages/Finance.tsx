import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { listAppointments, type AppointmentListItem } from '@/services/appointments'
import { createReceivable, listReceivables, patchReceivable, type ReceivableListItem, type ReceivableStatus } from '@/services/receivables'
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

function statusLabel(s: ReceivableStatus): string {
  if (s === 'pending') return 'pendente'
  if (s === 'paid') return 'pago'
  return 'estornado'
}

function moneyBRL(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2)}`
}

export default function FinancePage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'recepcao'

  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return toInputDate(d)
  })
  const [endDate, setEndDate] = useState(() => toInputDate(new Date()))
  const [statusFilter, setStatusFilter] = useState<ReceivableStatus | ''>('')

  const [items, setItems] = useState<ReceivableListItem[]>([])
  const [totalPaidCents, setTotalPaidCents] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [createDay, setCreateDay] = useState(() => toInputDate(new Date()))
  const [dayAppointments, setDayAppointments] = useState<AppointmentListItem[]>([])
  const [appointmentId, setAppointmentId] = useState('')
  const [patientId, setPatientId] = useState('')
  const [amountCents, setAmountCents] = useState<number>(0)
  const [paymentMethod, setPaymentMethod] = useState('pix')
  const [status, setStatus] = useState<ReceivableStatus>('paid')
  const [notes, setNotes] = useState('')
  const [creating, setCreating] = useState(false)

  const range = useMemo(() => {
    const start = startOfDayIso(dateFromInput(startDate))
    const endExclusive = addDaysIso(startOfDayIso(dateFromInput(endDate)), 1)
    return { start, end: endExclusive }
  }, [startDate, endDate])

  const reload = async () => {
    if (!canManage) return
    setError(null)
    setLoading(true)
    try {
      const r = await listReceivables({ start: range.start, end: range.end, status: statusFilter || undefined })
      setItems(r.items)
      setTotalPaidCents(r.totalPaidCents)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar recebimentos')
    } finally {
      setLoading(false)
    }
  }

  const reloadAppointmentsForDay = async () => {
    if (!canManage) return
    try {
      const start = startOfDayIso(dateFromInput(createDay))
      const end = addDaysIso(start, 1)
      const a = await listAppointments({ start, end })
      const filtered = a.filter((x) => x.status !== 'cancelled')
      setDayAppointments(filtered)
      if (!appointmentId && filtered[0]) {
        setAppointmentId(filtered[0].id)
        setPatientId(filtered[0].patientId)
        setAmountCents(typeof filtered[0].priceCents === 'number' ? filtered[0].priceCents : 0)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar atendimentos do dia')
    }
  }

  useEffect(() => {
    reload()
  }, [range.start, range.end, statusFilter, canManage])

  useEffect(() => {
    reloadAppointmentsForDay()
  }, [createDay, canManage])

  useEffect(() => {
    const a = dayAppointments.find((x) => x.id === appointmentId)
    if (!a) return
    setPatientId(a.patientId)
    setAmountCents(typeof a.priceCents === 'number' ? a.priceCents : 0)
  }, [appointmentId, dayAppointments])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Financeiro</div>
          <div className="text-sm text-zinc-400">Total pago no período: {moneyBRL(totalPaidCents)}</div>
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
          Seu papel ({user?.role}) não tem permissão para acessar o financeiro.
        </div>
      )}

      {canManage && (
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
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Status</div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              >
                <option value="">Todos</option>
                <option value="pending">pendente</option>
                <option value="paid">pago</option>
                <option value="reversed">estornado</option>
              </select>
            </label>
            <div className="flex items-end">
              <div className="text-xs text-zinc-500">Período usa `receivedAt` quando existe, senão `createdAt`.</div>
            </div>
          </div>
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Registrar recebimento</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-6"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                const receivedAt = status === 'paid' ? new Date().toISOString() : undefined
                await createReceivable({
                  appointmentId,
                  patientId,
                  status,
                  amountCents,
                  paymentMethod,
                  receivedAt,
                  notes: notes.trim() || undefined,
                })
                setNotes('')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao registrar recebimento')
              } finally {
                setCreating(false)
              }
            }}
          >
            <label className="block md:col-span-1">
              <div className="text-xs font-medium text-zinc-300">Dia</div>
              <input
                type="date"
                value={createDay}
                onChange={(e) => setCreateDay(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block md:col-span-2">
              <div className="text-xs font-medium text-zinc-300">Atendimento</div>
              <select
                value={appointmentId}
                onChange={(e) => setAppointmentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              >
                {dayAppointments.length === 0 && <option value="">Nenhum atendimento no dia</option>}
                {dayAppointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {new Date(a.startAt).toLocaleTimeString()} · {a.patientName} · {a.serviceName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Status</div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ReceivableStatus)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              >
                <option value="paid">pago</option>
                <option value="pending">pendente</option>
                <option value="reversed">estornado</option>
              </select>
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Valor (centavos)</div>
              <input
                value={amountCents}
                onChange={(e) => setAmountCents(Number(e.target.value))}
                type="number"
                min={0}
                step={50}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Forma</div>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
              >
                <option value="pix">pix</option>
                <option value="dinheiro">dinheiro</option>
                <option value="cartao">cartão</option>
                <option value="transferencia">transferência</option>
                <option value="outro">outro</option>
              </select>
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações"
              className="md:col-span-5 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={creating || !appointmentId}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? 'Registrando…' : 'Registrar'}
            </button>
          </form>
          <div className="mt-2 text-xs text-zinc-500">No MVP, o recebimento usa o horário atual quando status = pago.</div>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      {canManage && (
        <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
            <div className="col-span-4">Paciente</div>
            <div className="col-span-2">Atendimento</div>
            <div className="col-span-2">Valor</div>
            <div className="col-span-2">Forma</div>
            <div className="col-span-2">Status</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
            {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum recebimento.</div>}
            {!loading &&
              items.map((r) => (
                <div key={r.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                  <div className="col-span-4 truncate text-zinc-100">{r.patientName}</div>
                  <div className="col-span-2 text-xs text-zinc-400">{new Date(r.appointmentStartAt).toLocaleString()}</div>
                  <div className="col-span-2 text-zinc-200">{moneyBRL(r.amountCents)}</div>
                  <div className="col-span-2 truncate text-zinc-300">{r.paymentMethod}</div>
                  <div className="col-span-2">
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        const next = e.target.value as ReceivableStatus
                        try {
                          await patchReceivable(r.id, {
                            status: next,
                            receivedAt: next === 'paid' ? new Date().toISOString() : null,
                          })
                          await reload()
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Falha ao atualizar recebível')
                        }
                      }}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-sm outline-none"
                    >
                      <option value="pending">{statusLabel('pending')}</option>
                      <option value="paid">{statusLabel('paid')}</option>
                      <option value="reversed">{statusLabel('reversed')}</option>
                    </select>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </Shell>
  )
}
