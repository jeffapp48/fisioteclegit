import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export default function Shell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, tenant, clear } = useAuthStore()

  const linkClass = (path: string) => {
    const active = location.pathname === path
    return active
      ? 'rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100'
      : 'rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900'
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="border-b border-zinc-900 bg-zinc-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <Link to="/users" className="text-sm font-semibold tracking-wide">
              FISIOTECLE
            </Link>
            <div className="text-xs text-zinc-400">{tenant?.name || 'Clínica'}</div>
          </div>
          <div className="hidden items-center gap-1 md:flex">
            <Link to="/schedule" className={linkClass('/schedule')}>
              Agenda
            </Link>
            {(user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'recepcao') && (
              <Link to="/finance" className={linkClass('/finance')}>
                Financeiro
              </Link>
            )}
            {(user?.role === 'admin' || user?.role === 'gestor') && (
              <Link to="/reports" className={linkClass('/reports')}>
                Relatórios
              </Link>
            )}
            {(user?.role === 'admin' || user?.role === 'gestor') && (
              <Link to="/audit" className={linkClass('/audit')}>
                Auditoria
              </Link>
            )}
            <Link to="/users" className={linkClass('/users')}>
              Usuários
            </Link>
            <Link to="/patients" className={linkClass('/patients')}>
              Pacientes
            </Link>
            {(user?.role === 'admin' || user?.role === 'gestor') && (
              <Link to="/clinical/forms" className={linkClass('/clinical/forms')}>
                Formulários
              </Link>
            )}
            <Link to="/professionals" className={linkClass('/professionals')}>
              Profissionais
            </Link>
            <Link to="/services" className={linkClass('/services')}>
              Serviços
            </Link>
            <Link to="/rooms" className={linkClass('/rooms')}>
              Salas
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-xs text-zinc-400 md:block">
              {user?.email} · {user?.role}
            </div>
            <button
              type="button"
              onClick={() => {
                clear()
                navigate('/login')
              }}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-900"
            >
              Sair
            </button>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-6 py-6">{children}</div>
    </div>
  )
}
