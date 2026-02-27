import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { createService, deleteService, listServices, patchService, type ServiceListItem } from '@/services/services'
import { useAuthStore } from '@/stores/authStore'
import { formatBrlFromCents, parseBrlToCents } from '@/lib/money'

export default function ServicesPage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor'

  const [items, setItems] = useState<ServiceListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedGroup, setSelectedGroup] = useState<string>('')

  const [name, setName] = useState('')
  const [planKind, setPlanKind] = useState<'recurring' | 'package' | 'single'>('single')
  const [frequencyPerWeek, setFrequencyPerWeek] = useState<number>(2)
  const [billingPeriod, setBillingPeriod] = useState<'mensal' | 'trimestral' | 'semestral' | 'anual'>('mensal')
  const [sessionsCount, setSessionsCount] = useState<number>(10)
  const [duration, setDuration] = useState<number>(50)
  const [priceBrl, setPriceBrl] = useState<string>('0,00')
  const [creating, setCreating] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingPlanKind, setEditingPlanKind] = useState<'recurring' | 'package' | 'single'>('single')
  const [editingFrequencyPerWeek, setEditingFrequencyPerWeek] = useState<number>(2)
  const [editingBillingPeriod, setEditingBillingPeriod] = useState<'mensal' | 'trimestral' | 'semestral' | 'anual'>('mensal')
  const [editingSessionsCount, setEditingSessionsCount] = useState<number>(10)
  const [editingDuration, setEditingDuration] = useState<number>(50)
  const [editingPriceBrl, setEditingPriceBrl] = useState<string>('0,00')

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const r = await listServices()
      setItems(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar serviços')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [])

  const activeCount = useMemo(() => items.filter((i) => i.isActive).length, [items])
  const groups = useMemo(() => {
    const s = new Set<string>()
    for (const it of items) {
      if (it.groupName?.trim()) s.add(it.groupName.trim())
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b))
  }, [items])
  const grouped = useMemo(() => {
    const by = new Map<string, ServiceListItem[]>()
    for (const it of items) {
      const key = it.groupName?.trim() || 'Sem pasta'
      const list = by.get(key) ?? []
      list.push(it)
      by.set(key, list)
    }
    return Array.from(by.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [items])

  useEffect(() => {
    if (!selectedGroup && groups.length > 0) setSelectedGroup(groups[0])
  }, [groups, selectedGroup])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Serviços</div>
          <div className="text-sm text-zinc-400">{activeCount} ativos</div>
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
          Seu papel ({user?.role}) não tem permissão para criar/editar serviços.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Cadastro (serviço principal → planos)</div>

          <div className="mt-3 grid gap-3 md:grid-cols-5">
            <div className="md:col-span-3">
              <input
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                list="service-groups"
                placeholder="Serviço principal (ex.: Pilates)"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <datalist id="service-groups">
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
            <div className="md:col-span-2 text-xs text-zinc-500">
              Digite um novo para criar, ou selecione um existente.
            </div>
          </div>

          <form
            className="mt-3 grid gap-3 md:grid-cols-5"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                if (selectedGroup.trim().length < 2) {
                  setError('Informe um serviço principal (mínimo 2 caracteres) antes de cadastrar planos.')
                  return
                }
                await createService({
                  groupName: selectedGroup.trim(),
                  name,
                  planKind,
                  frequencyPerWeek: planKind === 'recurring' ? frequencyPerWeek : undefined,
                  billingPeriod: planKind === 'recurring' ? billingPeriod : undefined,
                  sessionsCount: planKind === 'package' ? sessionsCount : undefined,
                  defaultDurationMinutes: duration || undefined,
                  basePriceCents: parseBrlToCents(priceBrl) || undefined,
                })
                setName('')
                setPlanKind('single')
                setFrequencyPerWeek(2)
                setBillingPeriod('mensal')
                setSessionsCount(10)
                setDuration(50)
                setPriceBrl('0,00')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao cadastrar serviço')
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
              placeholder="Nome do plano (ex.: 02x semana mensal)"
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <select
              value={planKind}
              onChange={(e) => setPlanKind(e.target.value as any)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="single">Avulso</option>
              <option value="recurring">Recorrente</option>
              <option value="package">Pacote (sessões)</option>
            </select>
            {planKind === 'recurring' && (
              <div className="grid grid-cols-2 gap-3 md:col-span-2">
                <input
                  value={frequencyPerWeek}
                  onChange={(e) => setFrequencyPerWeek(Number(e.target.value))}
                  type="number"
                  min={1}
                  max={7}
                  step={1}
                  placeholder="x/semana"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <select
                  value={billingPeriod}
                  onChange={(e) => setBillingPeriod(e.target.value as any)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="mensal">Mensal</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </div>
            )}
            {planKind === 'package' && (
              <input
                value={sessionsCount}
                onChange={(e) => setSessionsCount(Number(e.target.value))}
                type="number"
                min={1}
                max={500}
                step={1}
                placeholder="Sessões (ex.: 10)"
                className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            )}
            <input
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              type="number"
              min={5}
              max={600}
              step={5}
              placeholder="Duração (min)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={priceBrl}
              onChange={(e) => setPriceBrl(e.target.value)}
              inputMode="decimal"
              placeholder="Preço (R$) ex.: 379,00"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <div className="md:col-span-5 text-xs text-zinc-500">Digite em reais com vírgula (ex.: 379,00)</div>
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
        {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
        {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum serviço.</div>}
        {!loading && (
          <div className="divide-y divide-zinc-900">
            {grouped.map(([folder, list]) => (
              <div key={folder}>
                <div className="bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">{folder}</div>
                <div className="divide-y divide-zinc-900">
                  {list.map((s) => (
                    <div key={s.id} className="grid grid-cols-12 items-center gap-2 px-4 py-3 text-sm">
                      <div className="col-span-5 truncate text-zinc-100">{s.name}</div>
                      <div className="col-span-2 truncate text-zinc-300">
                        {s.planKind === 'recurring'
                          ? `${s.frequencyPerWeek ?? '—'}x/${s.billingPeriod ?? '—'}`
                          : s.planKind === 'package'
                            ? `${s.sessionsCount ?? '—'} sessões`
                            : 'avulso'}
                      </div>
                      <div className="col-span-2 whitespace-nowrap text-zinc-300">{s.defaultDurationMinutes ? `${s.defaultDurationMinutes} min` : '—'}</div>
                      <div className="col-span-1 whitespace-nowrap text-right tabular-nums text-zinc-300">
                        {typeof s.basePriceCents === 'number' ? formatBrlFromCents(s.basePriceCents) : '—'}
                      </div>
                      <div className="col-span-2 flex justify-end gap-2">
                        {canManage && (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(s.id)
                                setEditingName(s.name)
                                setEditingPlanKind(s.planKind ?? 'single')
                                setEditingFrequencyPerWeek(s.frequencyPerWeek ?? 2)
                                setEditingBillingPeriod(s.billingPeriod ?? 'mensal')
                                setEditingSessionsCount(s.sessionsCount ?? 10)
                                setEditingDuration(s.defaultDurationMinutes ?? 50)
                                setEditingPriceBrl(typeof s.basePriceCents === 'number' ? (s.basePriceCents / 100).toFixed(2).replace('.', ',') : '0,00')
                              }}
                              className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm('Excluir este plano?')) return
                                setError(null)
                                try {
                                  const r = await deleteService(s.id)
                                  if (r.deactivated) {
                                    setError('Este plano já tem atendimentos e foi desativado (não removido).')
                                  }
                                  await reload()
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Falha ao excluir')
                                }
                              }}
                              className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium text-red-200 hover:bg-zinc-900"
                            >
                              Excluir
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {canManage && editingId && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">Editar plano</div>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
            >
              Fechar
            </button>
          </div>

          <form
            className="mt-3 grid gap-3 md:grid-cols-5"
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              try {
                const item = items.find((x) => x.id === editingId)
                await patchService(editingId, {
                  name: editingName,
                  planKind: editingPlanKind,
                  frequencyPerWeek: editingPlanKind === 'recurring' ? editingFrequencyPerWeek : null,
                  billingPeriod: editingPlanKind === 'recurring' ? editingBillingPeriod : null,
                  sessionsCount: editingPlanKind === 'package' ? editingSessionsCount : null,
                  defaultDurationMinutes: editingDuration || null,
                  basePriceCents: parseBrlToCents(editingPriceBrl) || null,
                  groupName: item?.groupName ?? null,
                })
                setEditingId(null)
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao editar')
              }
            }}
          >
            <input
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              required
              minLength={2}
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <select
              value={editingPlanKind}
              onChange={(e) => setEditingPlanKind(e.target.value as any)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="single">Avulso</option>
              <option value="recurring">Recorrente</option>
              <option value="package">Pacote (sessões)</option>
            </select>
            {editingPlanKind === 'recurring' && (
              <div className="grid grid-cols-2 gap-3 md:col-span-2">
                <input
                  value={editingFrequencyPerWeek}
                  onChange={(e) => setEditingFrequencyPerWeek(Number(e.target.value))}
                  type="number"
                  min={1}
                  max={7}
                  step={1}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <select
                  value={editingBillingPeriod}
                  onChange={(e) => setEditingBillingPeriod(e.target.value as any)}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="mensal">Mensal</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </div>
            )}
            {editingPlanKind === 'package' && (
              <input
                value={editingSessionsCount}
                onChange={(e) => setEditingSessionsCount(Number(e.target.value))}
                type="number"
                min={1}
                max={500}
                step={1}
                className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            )}
            <input
              value={editingDuration}
              onChange={(e) => setEditingDuration(Number(e.target.value))}
              type="number"
              min={5}
              max={600}
              step={5}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={editingPriceBrl}
              onChange={(e) => setEditingPriceBrl(e.target.value)}
              inputMode="decimal"
              placeholder="Preço (R$)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Salvar alterações
            </button>
          </form>
        </div>
      )}
    </Shell>
  )
}
