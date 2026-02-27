import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { createProfessional, listProfessionals, patchProfessional, type ProfessionalListItem } from '@/services/professionals'
import { useAuthStore } from '@/stores/authStore'

function parseSpecialties(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

export default function ProfessionalsPage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor'

  const [items, setItems] = useState<ProfessionalListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [cpf, setCpf] = useState('')
  const [professionalRegistry, setProfessionalRegistry] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [email, setEmail] = useState('')
  const [specialties, setSpecialties] = useState('')
  const [creating, setCreating] = useState(false)

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const r = await listProfessionals()
      setItems(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar profissionais')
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
          <div className="text-lg font-semibold">Profissionais</div>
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
          Seu papel ({user?.role}) não tem permissão para criar/editar profissionais.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Cadastrar profissional</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-6"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                await createProfessional({
                  fullName,
                  cpf: cpf.trim() || undefined,
                  professionalRegistry: professionalRegistry.trim() || undefined,
                  whatsapp: whatsapp.trim() || undefined,
                  email: email.trim() || undefined,
                  specialties: parseSpecialties(specialties),
                })
                setFullName('')
                setCpf('')
                setProfessionalRegistry('')
                setWhatsapp('')
                setEmail('')
                setSpecialties('')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao cadastrar profissional')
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
              value={cpf}
              onChange={(e) => setCpf(e.target.value)}
              placeholder="CPF (opcional)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={professionalRegistry}
              onChange={(e) => setProfessionalRegistry(e.target.value)}
              placeholder="Registro (CREFITO)"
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
              value={specialties}
              onChange={(e) => setSpecialties(e.target.value)}
              placeholder="Especialidades (separar por vírgula)"
              className="md:col-span-5 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
          <div className="col-span-5">Nome</div>
          <div className="col-span-3">Registro</div>
          <div className="col-span-2">Contato</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1 text-right">Ações</div>
        </div>
        <div className="divide-y divide-zinc-900">
          {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
          {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum profissional.</div>}
          {!loading &&
            items.map((p) => (
              <div key={p.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                <div className="col-span-5">
                  <div className="truncate text-zinc-100">{p.fullName}</div>
                  <div className="mt-0.5 truncate text-xs text-zinc-500">{p.specialties.length ? p.specialties.join(', ') : '—'}</div>
                </div>
                <div className="col-span-3 truncate text-zinc-300">{p.professionalRegistry || '—'}</div>
                <div className="col-span-2 truncate text-zinc-300">{p.whatsapp || p.email || '—'}</div>
                <div className="col-span-1">
                  <span className={p.isActive ? 'text-emerald-300' : 'text-zinc-500'}>{p.isActive ? 'ativo' : 'inativo'}</span>
                </div>
                <div className="col-span-1 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        await patchProfessional(p.id, { isActive: !p.isActive })
                        await reload()
                      }}
                      className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                    >
                      {p.isActive ? 'Desativar' : 'Ativar'}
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

