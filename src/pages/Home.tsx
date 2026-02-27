import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export default function Home() {
  const navigate = useNavigate()
  const token = useAuthStore((s) => s.token)

  useEffect(() => {
    if (token) navigate('/users', { replace: true })
  }, [token, navigate])

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-xl px-6 py-16">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6">
          <div className="text-sm text-zinc-400">FISIOTECLE</div>
          <div className="mt-2 text-lg font-semibold">Inicializando…</div>
          <div className="mt-3 text-sm text-zinc-400">
            Acesse sua conta ou crie uma clínica para começar.
          </div>
          <div className="mt-6 flex gap-3">
            <Link
              to="/setup"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
            >
              Criar clínica
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
            >
              Entrar
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
