import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import { createAppointment, listAppointments, patchAppointment, type AppointmentListItem, type AppointmentStatus } from '@/services/appointments'
import { listPatients, type PatientListItem } from '@/services/patients'
import { listProfessionals, type ProfessionalListItem } from '@/services/professionals'
import { listServices, formatServiceName, type ServiceListItem } from '@/services/services'
import { listRooms, type RoomListItem } from '@/services/rooms'
import { useAuthStore } from '@/stores/authStore'

function startOfDayIso(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0))
  return d.toISOString()
}

function dateFromInput(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v))
  return new Date(y, (m ?? 1) - 1, d ?? 1, 0, 0, 0, 0)
}

function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
  const day = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - day)
  return d
}

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDaysIso(iso: string, days: number): string {
  const ms = Date.parse(iso)
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString()
}

function toInputDate(date: Date): string {
  return toYmd(date)
}

function toInputTime(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

function combineLocalDateTime(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map((v) => Number(v))
  const [hh, mm] = timeStr.split(':').map((v) => Number(v))
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, 0, 0)
  return dt.toISOString()
}

function minutesBetween(startIso: string, endIso: string): number {
  return Math.max(0, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000))
}

function statusLabel(s: AppointmentStatus): string {
  if (s === 'scheduled') return 'agendado'
  if (s === 'confirmed') return 'confirmado'
  if (s === 'done') return 'realizado'
  if (s === 'no_show') return 'faltou'
  return 'cancelado'
}

function statusClass(s: AppointmentStatus): string {
  if (s === 'done') return 'text-emerald-300'
  if (s === 'confirmed') return 'text-sky-300'
  if (s === 'scheduled') return 'text-zinc-200'
  if (s === 'no_show') return 'text-amber-300'
  return 'text-zinc-500'
}

export default function SchedulePage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'recepcao'
  const canClinical = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'profissional'

  const [day, setDay] = useState(() => toInputDate(new Date()))
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day')
  const [appointments, setAppointments] = useState<AppointmentListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [patients, setPatients] = useState<PatientListItem[]>([])
  const [professionals, setProfessionals] = useState<ProfessionalListItem[]>([])
  const [services, setServices] = useState<ServiceListItem[]>([])
  const [rooms, setRooms] = useState<RoomListItem[]>([])

  const [filterProfessionalId, setFilterProfessionalId] = useState<string>('')
  const [filterRoomId, setFilterRoomId] = useState<string>('')

  const [patientId, setPatientId] = useState('')
  const [professionalId, setProfessionalId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [roomId, setRoomId] = useState('')
  const [time, setTime] = useState(() => toInputTime(new Date()))
  const [durationMinutes, setDurationMinutes] = useState<number>(50)
  const [priceCents, setPriceCents] = useState<number>(0)
  const [notes, setNotes] = useState('')
  const [creating, setCreating] = useState(false)

  const [selected, setSelected] = useState<AppointmentListItem | null>(null)
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editDurationMinutes, setEditDurationMinutes] = useState<number>(50)
  const [editNotes, setEditNotes] = useState('')
  const [editCancelReason, setEditCancelReason] = useState('')
  const [updating, setUpdating] = useState(false)

  const range = useMemo(() => {
    const base = dateFromInput(day)
    if (viewMode === 'week') {
      const weekStart = startOfWeek(base)
      const start = startOfDayIso(weekStart)
      const end = addDaysIso(start, 7)
      return { start, end }
    }
    const start = startOfDayIso(base)
    const end = addDaysIso(start, 1)
    return { start, end }
  }, [day, viewMode])

  const weekDays = useMemo(() => {
    const base = dateFromInput(day)
    const start = startOfWeek(base)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(d.getDate() + i)
      return d
    })
  }, [day])

  const apptsByDay = useMemo(() => {
    const map = new Map<string, AppointmentListItem[]>()
    for (const a of appointments) {
      const key = toYmd(new Date(a.startAt))
      const list = map.get(key) ?? []
      list.push(a)
      map.set(key, list)
    }
    for (const [k, list] of map) {
      list.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
      map.set(k, list)
    }
    return map
  }, [appointments])

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const [a, p, pr, s, r] = await Promise.all([
        listAppointments({ start: range.start, end: range.end, professionalId: filterProfessionalId || undefined, roomId: filterRoomId || undefined }),
        listPatients({ limit: 200, offset: 0, onlyActive: true }),
        listProfessionals(),
        listServices(),
        listRooms(),
      ])
      setAppointments(a)
      setPatients(p.items)
      setProfessionals(pr)
      setServices(s)
      setRooms(r)

      if (!patientId && p.items[0]) setPatientId(p.items[0].id)
      if (!professionalId && pr[0]) setProfessionalId(pr[0].id)
      if (!serviceId && s[0]) {
        setServiceId(s[0].id)
        if (typeof s[0].defaultDurationMinutes === 'number') setDurationMinutes(s[0].defaultDurationMinutes)
        if (typeof s[0].basePriceCents === 'number') setPriceCents(s[0].basePriceCents)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar agenda')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [range.start, range.end])

  const selectedService = useMemo(() => services.find((s) => s.id === serviceId) ?? null, [services, serviceId])
  useEffect(() => {
    if (!selectedService) return
    if (typeof selectedService.defaultDurationMinutes === 'number') setDurationMinutes(selectedService.defaultDurationMinutes)
    if (typeof selectedService.basePriceCents === 'number') setPriceCents(selectedService.basePriceCents)
  }, [selectedService?.id])

  const onChangeStatus = async (id: string, status: AppointmentStatus) => {
    setError(null)
    try {
      if (status === 'cancelled') {
        const appt = appointments.find((a) => a.id === id)
        if (appt) {
          setSelected(appt)
          const s = new Date(appt.startAt)
          setEditDate(toYmd(s))
          setEditTime(toInputTime(s))
          setEditDurationMinutes(minutesBetween(appt.startAt, appt.endAt) || 50)
          setEditNotes(appt.notes ?? '')
          setEditCancelReason(appt.cancelReason ?? '')
          return
        }
      }
      await patchAppointment(id, { status })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao atualizar status')
    }
  }

  return (
    <Shell>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-lg font-semibold">Agenda</div>
          <div className="text-sm text-zinc-400">{appointments.length} atendimentos no dia</div>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="inline-flex overflow-hidden rounded-lg border border-zinc-800">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-2 text-sm ${viewMode === 'day' ? 'bg-zinc-900 text-zinc-100' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-900'}`}
            >
              Dia
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-2 text-sm ${viewMode === 'week' ? 'bg-zinc-900 text-zinc-100' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-900'}`}
            >
              Semana
            </button>
          </div>
          <input
            value={day}
            onChange={(e) => setDay(e.target.value)}
            type="date"
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
          />
          <select
            value={filterProfessionalId}
            onChange={(e) => {
              setFilterProfessionalId(e.target.value)
              setTimeout(reload, 0)
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
          >
            <option value="">Todos os profissionais</option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
          <select
            value={filterRoomId}
            onChange={(e) => {
              setFilterRoomId(e.target.value)
              setTimeout(reload, 0)
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
          >
            <option value="">Todas as salas</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={reload}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
          >
            Atualizar
          </button>
        </div>
      </div>

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Agendar atendimento</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-8"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                const startAt = combineLocalDateTime(day, time)
                const endAt = new Date(Date.parse(startAt) + durationMinutes * 60_000).toISOString()
                await createAppointment({
                  patientId,
                  professionalId,
                  serviceId,
                  roomId: roomId || undefined,
                  startAt,
                  endAt,
                  priceCents: priceCents || undefined,
                  notes: notes.trim() || undefined,
                })
                setNotes('')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao agendar atendimento')
              } finally {
                setCreating(false)
              }
            }}
          >
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <select
              value={professionalId}
              onChange={(e) => setProfessionalId(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatServiceName(s)}
                </option>
              ))}
            </select>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Sem sala</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              value={time}
              onChange={(e) => setTime(e.target.value)}
              type="time"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
            />
            <input
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              type="number"
              min={5}
              step={5}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
            />
            <input
              value={priceCents}
              onChange={(e) => setPriceCents(Number(e.target.value))}
              type="number"
              min={0}
              step={50}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Obs."
              className="md:col-span-7 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? 'Agendando…' : 'Agendar'}
            </button>
          </form>
          <div className="mt-2 text-xs text-zinc-500">
            Duração e preço são sugeridos pelo serviço e podem ser ajustados.
          </div>
        </div>
      )}

      {!canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para agendar. Você pode atualizar status dos seus atendimentos.
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
        {viewMode === 'day' && (
          <>
            <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
              <div className="col-span-2">Horário</div>
              <div className="col-span-4">Paciente</div>
              <div className="col-span-3">Profissional</div>
              <div className="col-span-2">Serviço</div>
              <div className="col-span-1 text-right">Status</div>
            </div>
            <div className="divide-y divide-zinc-900">
              {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
              {!loading && appointments.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum atendimento no período.</div>}
              {!loading &&
                appointments.map((a) => {
                  const start = new Date(a.startAt)
                  const end = new Date(a.endAt)
                  const dur = minutesBetween(a.startAt, a.endAt)
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSelected(a)
                        setEditDate(toYmd(start))
                        setEditTime(toInputTime(start))
                        setEditDurationMinutes(dur || 50)
                        setEditNotes(a.notes ?? '')
                        setEditCancelReason(a.cancelReason ?? '')
                      }}
                      className="grid w-full grid-cols-12 items-center px-4 py-3 text-left text-sm hover:bg-zinc-900/40"
                    >
                      <div className="col-span-2 text-zinc-200">
                        <div>
                          {toInputTime(start)}–{toInputTime(end)}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500">{dur} min{a.roomName ? ` · ${a.roomName}` : ''}</div>
                      </div>
                      <div className="col-span-4 truncate text-zinc-100">{a.patientName}</div>
                      <div className="col-span-3 truncate text-zinc-300">{a.professionalName}</div>
                      <div className="col-span-2 truncate text-zinc-300">
                        <div className="truncate">{a.serviceName}</div>
                        {canClinical && (
                          <div className="mt-0.5 text-xs">
                            <Link
                              to={`/appointments/${a.id}/clinical`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-indigo-300 hover:text-indigo-200"
                            >
                              Avaliação
                            </Link>
                          </div>
                        )}
                      </div>
                      <div className="col-span-1 text-right">
                        <select
                          value={a.status}
                          onChange={(e) => {
                            e.stopPropagation()
                            onChangeStatus(a.id, e.target.value as AppointmentStatus)
                          }}
                          className={`w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs outline-none ${statusClass(
                            a.status,
                          )}`}
                        >
                          <option value="scheduled">{statusLabel('scheduled')}</option>
                          <option value="confirmed">{statusLabel('confirmed')}</option>
                          <option value="done">{statusLabel('done')}</option>
                          <option value="no_show">{statusLabel('no_show')}</option>
                          <option value="cancelled">{statusLabel('cancelled')}</option>
                        </select>
                      </div>
                    </button>
                  )
                })}
            </div>
          </>
        )}
        {viewMode === 'week' && (
          <div className="grid gap-px bg-zinc-900 md:grid-cols-7">
            {weekDays.map((d) => {
              const key = toYmd(d)
              const list = apptsByDay.get(key) ?? []
              return (
                <div key={key} className="bg-zinc-950">
                  <div className="border-b border-zinc-900 px-3 py-2">
                    <div className="text-xs font-semibold text-zinc-300">{key}</div>
                    <div className="text-xs text-zinc-500">{list.length} atend.</div>
                  </div>
                  <div className="max-h-[420px] overflow-auto">
                    {loading && <div className="px-3 py-3 text-sm text-zinc-400">Carregando…</div>}
                    {!loading && list.length === 0 && <div className="px-3 py-3 text-sm text-zinc-400">—</div>}
                    {!loading &&
                      list.map((a) => {
                        const start = new Date(a.startAt)
                        const end = new Date(a.endAt)
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setSelected(a)
                              setEditDate(toYmd(start))
                              setEditTime(toInputTime(start))
                              setEditDurationMinutes(minutesBetween(a.startAt, a.endAt) || 50)
                              setEditNotes(a.notes ?? '')
                              setEditCancelReason(a.cancelReason ?? '')
                            }}
                            className="w-full border-b border-zinc-900 px-3 py-2 text-left hover:bg-zinc-900/40"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="truncate text-xs font-semibold text-zinc-200">
                                {toInputTime(start)}–{toInputTime(end)}
                              </div>
                              <div className={`text-[11px] ${statusClass(a.status as AppointmentStatus)}`}>{statusLabel(a.status as AppointmentStatus)}</div>
                            </div>
                            <div className="mt-0.5 truncate text-xs text-zinc-300">{a.patientName}</div>
                            <div className="mt-0.5 truncate text-[11px] text-zinc-500">{a.professionalName}</div>
                          </button>
                        )
                      })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 md:items-center">
          <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-zinc-100">{selected.patientName}</div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  {selected.professionalName} · {selected.serviceName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-zinc-800 px-3 py-2 text-sm hover:bg-zinc-900"
              >
                Fechar
              </button>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <label className="block md:col-span-2">
                <div className="text-xs font-medium text-zinc-300">Data</div>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Hora</div>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Duração (min)</div>
                <input
                  type="number"
                  min={5}
                  step={5}
                  value={editDurationMinutes}
                  onChange={(e) => setEditDurationMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                />
              </label>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Observações</div>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Motivo do cancelamento</div>
                <textarea
                  value={editCancelReason}
                  onChange={(e) => setEditCancelReason(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2">
                <Link
                  to={`/appointments/${selected.id}/clinical`}
                  className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium text-indigo-300 hover:bg-zinc-900"
                >
                  Abrir avaliação
                </Link>
                <button
                  type="button"
                  disabled={updating}
                  onClick={async () => {
                    setUpdating(true)
                    setError(null)
                    try {
                      await patchAppointment(selected.id, { notes: editNotes.trim() ? editNotes.trim() : null })
                      await reload()
                      setSelected(null)
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Falha ao salvar')
                    } finally {
                      setUpdating(false)
                    }
                  }}
                  className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900 disabled:opacity-60"
                >
                  Salvar obs.
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={updating}
                  onClick={async () => {
                    setUpdating(true)
                    setError(null)
                    try {
                      const startAt = combineLocalDateTime(editDate, editTime)
                      const endAt = new Date(Date.parse(startAt) + editDurationMinutes * 60_000).toISOString()
                      await patchAppointment(selected.id, {
                        startAt,
                        endAt,
                        status: selected.status === 'cancelled' ? 'scheduled' : undefined,
                        cancelReason: selected.status === 'cancelled' ? null : undefined,
                      })
                      await reload()
                      setSelected(null)
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Falha ao reagendar')
                    } finally {
                      setUpdating(false)
                    }
                  }}
                  className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
                >
                  Reagendar
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={async () => {
                    setUpdating(true)
                    setError(null)
                    try {
                      await patchAppointment(selected.id, {
                        status: 'cancelled',
                        cancelReason: editCancelReason.trim() ? editCancelReason.trim() : null,
                      })
                      await reload()
                      setSelected(null)
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Falha ao cancelar')
                    } finally {
                      setUpdating(false)
                    }
                  }}
                  className="rounded-lg border border-red-900/60 bg-red-950/40 px-4 py-2 text-sm font-semibold text-red-200 hover:bg-red-950 disabled:opacity-60"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}
