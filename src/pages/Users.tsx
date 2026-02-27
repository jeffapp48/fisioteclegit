import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import { createUser, listUsers, patchUser, type UserListItem } from '@/services/users'
import { useAuthStore } from '@/stores/authStore'

const roles: UserListItem['role'][] = ['admin', 'gestor', 'recepcao', 'profissional']

export default function UsersPage() {
  const user = useAuthStore((s) => s.user)
  const [items, setItems] = useState<UserListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserListItem['role']>('profissional')
  const [creating, setCreating] = useState(false)

  const canManage = user?.role === 'admin'

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const r = await listUsers()
      setItems(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar usuários')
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
          <div className="text-lg font-semibold">Usuários</div>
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
          Seu papel ({user?.role}) não tem permissão para gerir usuários.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Criar usuário</div>
          <form
            className="mt-3 grid gap-3 md:grid-cols-4"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                await createUser({ email, password, role })
                setEmail('')
                setPassword('')
                setRole('profissional')
                await reload()
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao criar usuário')
              } finally {
                setCreating(false)
              }
            }}
          >
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              placeholder="email@exemplo.com"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
              minLength={8}
              placeholder="senha (mín. 8)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserListItem['role'])}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? 'Criando…' : 'Criar'}
            </button>
          </form>
          <div className="mt-2 text-xs text-zinc-500">O e-mail é único no sistema neste MVP.</div>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
        <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
          <div className="col-span-6">E-mail</div>
          <div className="col-span-3">Papel</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-1 text-right">Ações</div>
        </div>
        <div className="divide-y divide-zinc-900">
          {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
          {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum usuário.</div>}
          {!loading &&
            items.map((u) => (
              <div key={u.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                <div className="col-span-6 truncate text-zinc-100">{u.email}</div>
                <div className="col-span-3">
                  {canManage ? (
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        const nextRole = e.target.value as UserListItem['role']
                        await patchUser(u.id, { role: nextRole })
                        await reload()
                      }}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-sm outline-none"
                    >
                      {roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-zinc-300">{u.role}</div>
                  )}
                </div>
                <div className="col-span-2">
                  <span className={u.isActive ? 'text-emerald-300' : 'text-zinc-500'}>
                    {u.isActive ? 'ativo' : 'inativo'}
                  </span>
                </div>
                <div className="col-span-1 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        await patchUser(u.id, { isActive: !u.isActive })
                        await reload()
                      }}
                      className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                    >
                      {u.isActive ? 'Desativar' : 'Ativar'}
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

