import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Shell from '@/components/Shell'
import { createPatient, listPatients, patchPatient, type PatientListItem } from '@/services/patients'
import { useAuthStore } from '@/stores/authStore'

function calcAge(birthDate?: string): number | null {
  if (!birthDate) return null
  const d = new Date(birthDate)
  if (Number.isNaN(d.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1
  return age
}

export default function PatientsPage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'recepcao'

  const [items, setItems] = useState<PatientListItem[]>([])
  const [total, setTotal] = useState(0)
  const [limit, setLimit] = useState(100)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [q, setQ] = useState('')
  const [onlyActive, setOnlyActive] = useState(true)

  const [fullName, setFullName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [cpf, setCpf] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [cep, setCep] = useState('')
  const [addressLine, setAddressLine] = useState('')
  const [addressNumber, setAddressNumber] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState('')
  const [notes, setNotes] = useState('')
  const [creating, setCreating] = useState(false)

  const reload = async (override?: { q?: string; onlyActive?: boolean; offset?: number; limit?: number }) => {
    setError(null)
    setLoading(true)
    try {
      const nextOffset = override?.offset ?? 0
      const nextLimit = override?.limit ?? limit
      const r = await listPatients({
        q: (override?.q ?? q).trim() || undefined,
        onlyActive: override?.onlyActive ?? onlyActive,
        limit: nextLimit,
        offset: nextOffset,
      })
      setItems(r.items)
      setTotal(r.total)
      setOffset(r.offset)
      setLimit(r.limit)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar pacientes')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [])

  const activeCount = useMemo(() => items.filter((i) => i.isActive).length, [items])
  const page = Math.floor(offset / limit) + 1
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Pacientes</div>
          <div className="text-sm text-zinc-400">
            {activeCount} ativos · {total} no total · página {page}/{totalPages}
          </div>
        </div>
        <button
          type="button"
          onClick={() => reload()}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome, CPF ou telefone"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={() => reload({ q })}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
          >
            Buscar
          </button>
        </div>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={onlyActive}
            onChange={(e) => {
              const v = e.target.checked
              setOnlyActive(v)
              reload({ onlyActive: v })
            }}
          />
          Só ativos
        </label>
        <div className="flex items-center gap-2">
          <select
            value={limit}
            onChange={(e) => {
              const v = Number(e.target.value)
              reload({ offset: 0, limit: v })
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <button
            type="button"
            disabled={offset === 0}
            onClick={() => reload({ offset: Math.max(0, offset - limit) })}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900 disabled:opacity-60"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={offset + limit >= total}
            onClick={() => reload({ offset: offset + limit })}
            className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900 disabled:opacity-60"
          >
            Próxima
          </button>
        </div>
      </div>

      {!canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para cadastrar/editar pacientes.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Cadastrar paciente</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-6"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                await createPatient({
                  fullName,
                  birthDate: birthDate.trim() || undefined,
                  cpf: cpf.trim() || undefined,
                  whatsapp: whatsapp.trim() || undefined,
                  email: email.trim() || undefined,
                  cep: cep.trim() || undefined,
                  addressLine: addressLine.trim() || undefined,
                  addressNumber: addressNumber.trim() || undefined,
                  neighborhood: neighborhood.trim() || undefined,
                  city: city.trim() || undefined,
                  state: state.trim() || undefined,
                  preferredPaymentMethod: preferredPaymentMethod.trim() || undefined,
                  notes: notes.trim() || undefined,
                })
                setFullName('')
                setBirthDate('')
                setCpf('')
                setWhatsapp('')
                setEmail('')
                setCep('')
                setAddressLine('')
                setAddressNumber('')
                setNeighborhood('')
                setCity('')
                setState('')
                setPreferredPaymentMethod('')
                setNotes('')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao cadastrar paciente')
              } finally {
                setCreating(false)
              }
            }}
          >
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              minLength={2}
              placeholder="Nome completo"
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              placeholder="Nascimento (YYYY-MM-DD)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={cpf}
              onChange={(e) => setCpf(e.target.value)}
              placeholder="CPF"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="WhatsApp"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="E-mail"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />

            <input
              value={cep}
              onChange={(e) => setCep(e.target.value)}
              placeholder="CEP"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Endereço (rua/avenida)"
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={addressNumber}
              onChange={(e) => setAddressNumber(e.target.value)}
              placeholder="Número"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="Bairro"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Cidade"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="UF"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />

            <input
              value={preferredPaymentMethod}
              onChange={(e) => setPreferredPaymentMethod(e.target.value)}
              placeholder="Forma de pagamento (ex.: Pix)"
              className="md:col-span-3 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações"
              className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
          <div className="col-span-5">Paciente</div>
          <div className="col-span-2">CPF</div>
          <div className="col-span-3">Contato</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1 text-right">Ações</div>
        </div>
        <div className="divide-y divide-zinc-900">
          {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
          {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum paciente.</div>}
          {!loading &&
            items.map((p) => {
              const age = calcAge(p.birthDate)
              return (
                <div key={p.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                  <div className="col-span-5">
                    <div className="truncate text-zinc-100">
                      <Link to={`/patients/${p.id}`} className="text-indigo-300 hover:text-indigo-200">
                        {p.fullName}
                      </Link>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500">
                      {p.birthDate ? `${p.birthDate}${age !== null ? ` · ${age} anos` : ''}` : '—'}
                    </div>
                  </div>
                  <div className="col-span-2 truncate text-zinc-300">{p.cpf || '—'}</div>
                  <div className="col-span-3 truncate text-zinc-300">{p.whatsapp || p.phone || p.email || '—'}</div>
                  <div className="col-span-1">
                    <span className={p.isActive ? 'text-emerald-300' : 'text-zinc-500'}>{p.isActive ? 'ativo' : 'inativo'}</span>
                  </div>
                  <div className="col-span-1 text-right">
                    {canManage && (
                      <button
                        type="button"
                        onClick={async () => {
                          await patchPatient(p.id, { isActive: !p.isActive })
                          await reload()
                        }}
                        className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                      >
                        {p.isActive ? 'Desativar' : 'Ativar'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
        </div>
      </div>
    </Shell>
  )
}
