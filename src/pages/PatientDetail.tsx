import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Shell from '@/components/Shell'
import { downloadAttachment, listAttachments, type AttachmentListItem } from '@/services/attachments'
import { listClinicalResponses, type ClinicalResponseListItem } from '@/services/clinicalResponses'
import { getPatient, listPatientAppointments, type PatientAppointmentListItem, type PatientListItem } from '@/services/patients'
import { useAuthStore } from '@/stores/authStore'

function moneyBRL(cents?: number): string {
  if (typeof cents !== 'number') return '—'
  return `R$ ${(cents / 100).toFixed(2)}`
}

export default function PatientDetailPage() {
  const params = useParams()
  const patientId = params.patientId || ''
  const user = useAuthStore((s) => s.user)
  const canSeeClinical = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'profissional'
  const canSeePatientAttachments = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'recepcao'

  const [patient, setPatient] = useState<PatientListItem | null>(null)
  const [appointments, setAppointments] = useState<PatientAppointmentListItem[]>([])
  const [responses, setResponses] = useState<ClinicalResponseListItem[]>([])
  const [attachments, setAttachments] = useState<AttachmentListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const p = await getPatient(patientId)
      const a = await listPatientAppointments(patientId)
      setPatient(p)
      setAppointments(a)

      if (canSeeClinical) {
        const r = await listClinicalResponses({ patientId })
        setResponses(r)
      } else {
        setResponses([])
      }

      if (canSeePatientAttachments) {
        const att = await listAttachments({ patientId })
        setAttachments(att)
      } else {
        setAttachments([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar paciente')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!patientId) return
    reload()
  }, [patientId])

  const lastAppointments = useMemo(() => appointments.slice(0, 50), [appointments])

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Paciente</div>
          <div className="text-sm text-zinc-400">
            <Link to="/patients" className="text-indigo-300 hover:text-indigo-200">
              Voltar para pacientes
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      {loading && <div className="mt-4 text-sm text-zinc-400">Carregando…</div>}

      {!loading && patient && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold text-zinc-100">{patient.fullName}</div>
          <div className="mt-1 grid gap-2 text-sm text-zinc-300 md:grid-cols-3">
            <div>CPF: {patient.cpf || '—'}</div>
            <div>WhatsApp: {patient.whatsapp || patient.phone || '—'}</div>
            <div>E-mail: {patient.email || '—'}</div>
          </div>
          <div className="mt-2 text-xs text-zinc-500">Pagamento preferencial: {patient.preferredPaymentMethod || '—'}</div>
        </div>
      )}

      {!loading && (
        <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
            <div className="col-span-3">Data</div>
            <div className="col-span-3">Profissional</div>
            <div className="col-span-3">Serviço</div>
            <div className="col-span-2">Valor</div>
            <div className="col-span-1 text-right">Ações</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {appointments.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Sem atendimentos.</div>}
            {lastAppointments.map((a) => (
              <div key={a.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                <div className="col-span-3 text-zinc-200">{new Date(a.startAt).toLocaleString()}</div>
                <div className="col-span-3 truncate text-zinc-300">{a.professionalName}</div>
                <div className="col-span-3 truncate text-zinc-300">{a.serviceName}</div>
                <div className="col-span-2 text-zinc-200">{moneyBRL(a.priceCents)}</div>
                <div className="col-span-1 text-right">
                  <Link
                    to={`/appointments/${a.id}/clinical`}
                    className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium text-indigo-300 hover:bg-zinc-900"
                  >
                    Avaliação
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {canSeeClinical && !loading && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Avaliações</div>
          <div className="mt-2 space-y-2">
            {responses.length === 0 && <div className="text-sm text-zinc-400">Sem avaliações para este paciente.</div>}
            {responses.slice(0, 50).map((r) => (
              <div key={r.id} className="rounded-lg border border-zinc-800 bg-zinc-950/40 px-3 py-2">
                <div className="flex items-center justify-between">
                  <div className="truncate text-sm text-zinc-100">{r.formName}</div>
                  <div className="text-xs text-zinc-400">{r.status}</div>
                </div>
                <div className="mt-1 text-xs text-zinc-500">Atualizado em {new Date(r.updatedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {canSeePatientAttachments && !loading && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">Anexos do paciente</div>
            <button
              type="button"
              onClick={async () => {
                try {
                  const att = await listAttachments({ patientId })
                  setAttachments(att)
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Falha ao carregar anexos')
                }
              }}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs hover:bg-zinc-900"
            >
              Atualizar
            </button>
          </div>
          <div className="mt-3 overflow-hidden rounded-xl border border-zinc-800">
            <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
              <div className="col-span-7">Arquivo</div>
              <div className="col-span-3">Data</div>
              <div className="col-span-2 text-right">Ações</div>
            </div>
            <div className="divide-y divide-zinc-900">
              {attachments.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum anexo.</div>}
              {attachments.slice(0, 50).map((a) => (
                <div key={a.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                  <div className="col-span-7 truncate text-zinc-100">{a.filename}</div>
                  <div className="col-span-3 text-xs text-zinc-400">{new Date(a.createdAt).toLocaleString()}</div>
                  <div className="col-span-2 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const { blob, filename } = await downloadAttachment(a.id)
                          const url = URL.createObjectURL(blob)
                          const link = document.createElement('a')
                          link.href = url
                          link.download = filename
                          document.body.appendChild(link)
                          link.click()
                          link.remove()
                          URL.revokeObjectURL(url)
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Falha ao baixar anexo')
                        }
                      }}
                      className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                    >
                      Baixar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}

