import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { setupTenant } from '@/services/auth'
import { useAuthStore } from '@/stores/authStore'

export default function SetupPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const [tenantName, setTenantName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-md px-6 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6">
          <div className="text-sm text-zinc-400">FISIOTECLE</div>
          <div className="mt-2 text-lg font-semibold">Criar clínica</div>
          <div className="mt-1 text-sm text-zinc-400">
            Já tem uma conta? <Link to="/login" className="text-indigo-300 hover:text-indigo-200">Entrar</Link>
          </div>

          <form
            className="mt-6 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setBusy(true)
              try {
                const r = await setupTenant({ tenantName, adminEmail, adminPassword })
                setSession({ token: r.token, user: r.user, tenant: r.tenant })
                navigate('/users')
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao criar clínica')
              } finally {
                setBusy(false)
              }
            }}
          >
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Nome da clínica</div>
              <input
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                required
                minLength={2}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">E-mail do admin</div>
              <input
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                type="email"
                required
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Senha do admin</div>
              <input
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                type="password"
                required
                minLength={8}
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
              <div className="mt-1 text-xs text-zinc-500">Mínimo de 8 caracteres</div>
            </label>

            {error && <div className="rounded-lg border border-red-900/40 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {busy ? 'Criando…' : 'Criar clínica'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
