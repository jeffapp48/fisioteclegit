import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login } from '@/services/auth'
import { useAuthStore } from '@/stores/authStore'

export default function LoginPage() {
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-md px-6 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6">
          <div className="text-sm text-zinc-400">FISIOTECLE</div>
          <div className="mt-2 text-lg font-semibold">Entrar</div>
          <div className="mt-1 text-sm text-zinc-400">
            Ainda não tem clínica? <Link to="/setup" className="text-indigo-300 hover:text-indigo-200">Criar agora</Link>
          </div>

          <form
            className="mt-6 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              setBusy(true)
              try {
                const r = await login({ email, password })
                setSession({ token: r.token, user: r.user, tenant: r.tenant })
                navigate('/users')
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao entrar')
              } finally {
                setBusy(false)
              }
            }}
          >
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">E-mail</div>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </label>
            <label className="block">
              <div className="text-xs font-medium text-zinc-300">Senha</div>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                required
                className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </label>

            {error && <div className="rounded-lg border border-red-900/40 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

