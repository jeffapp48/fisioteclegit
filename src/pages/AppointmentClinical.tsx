import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Shell from '@/components/Shell'
import { getAppointment, type AppointmentListItem } from '@/services/appointments'
import { getClinicalForm, listClinicalForms, type ClinicalFormDetail, type ClinicalFormListItem } from '@/services/clinicalForms'
import {
  createClinicalResponse,
  listClinicalResponses,
  patchClinicalResponse,
  type ClinicalResponseListItem,
  type ClinicalResponseStatus,
} from '@/services/clinicalResponses'
import { useAuthStore } from '@/stores/authStore'
import { downloadAttachment, listAttachments, uploadAttachment, type AttachmentListItem } from '@/services/attachments'

function asString(v: unknown): string {
  return typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v)
}

function asNumber(v: unknown): string {
  return typeof v === 'number' ? String(v) : ''
}

export default function AppointmentClinicalPage() {
  const params = useParams()
  const appointmentId = params.appointmentId || ''
  const user = useAuthStore((s) => s.user)
  const canViewClinical = user?.role === 'admin' || user?.role === 'gestor' || user?.role === 'profissional'

  const [appointment, setAppointment] = useState<AppointmentListItem | null>(null)
  const [forms, setForms] = useState<ClinicalFormListItem[]>([])
  const [selectedFormId, setSelectedFormId] = useState<string>('')
  const [formDetail, setFormDetail] = useState<ClinicalFormDetail | null>(null)
  const [responses, setResponses] = useState<ClinicalResponseListItem[]>([])
  const [currentResponse, setCurrentResponse] = useState<ClinicalResponseListItem | null>(null)
  const [answers, setAnswers] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [attachments, setAttachments] = useState<AttachmentListItem[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const isFinal = currentResponse?.status === 'final'

  const reload = async (keepFormId?: string) => {
    setError(null)
    setBusy(true)
    try {
      const [a, f, r] = await Promise.all([
        getAppointment(appointmentId),
        listClinicalForms(),
        listClinicalResponses({ appointmentId }),
      ])
      const att = await listAttachments({ appointmentId })
      const activeForms = f.filter((x) => x.isActive)
      setAppointment(a)
      setForms(activeForms)
      setResponses(r)
      setAttachments(att)

      const nextFormId = keepFormId || selectedFormId || activeForms[0]?.id || ''
      setSelectedFormId(nextFormId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar avaliação')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!appointmentId) return
    reload()
  }, [appointmentId])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!selectedFormId) {
        setFormDetail(null)
        setCurrentResponse(null)
        setAnswers({})
        return
      }
      setError(null)
      try {
        const [detail, r] = await Promise.all([getClinicalForm(selectedFormId), listClinicalResponses({ appointmentId })])
        if (cancelled) return
        setFormDetail(detail)
        setResponses(r)
        const existing = r.find((x) => x.formId === selectedFormId) ?? null
        setCurrentResponse(existing)
        setAnswers(existing?.answers ?? {})
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Falha ao carregar template')
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [selectedFormId, appointmentId])

  const missingRequired = useMemo(() => {
    if (!formDetail) return [] as string[]
    return formDetail.fields
      .filter((f) => f.required)
      .filter((f) => {
        const v = answers[f.key]
        if (v === null || v === undefined) return true
        if (typeof v === 'string') return v.trim().length === 0
        return false
      })
      .map((f) => f.label)
  }, [formDetail, answers])

  const onSave = async (status: ClinicalResponseStatus) => {
    if (!appointment) return
    if (!selectedFormId) return
    if (status === 'final' && missingRequired.length > 0) {
      setError(`Preencha os campos obrigatórios: ${missingRequired.join(', ')}`)
      return
    }
    setSaving(true)
    setError(null)
    try {
      if (!currentResponse) {
        const created = await createClinicalResponse({
          formId: selectedFormId,
          appointmentId: appointment.id,
          patientId: appointment.patientId,
          status,
          answers,
        })
        const r = await listClinicalResponses({ appointmentId })
        const next = r.find((x) => x.id === created.id) ?? r.find((x) => x.formId === selectedFormId) ?? null
        setResponses(r)
        setCurrentResponse(next)
      } else {
        await patchClinicalResponse(currentResponse.id, { status, answers })
        const r = await listClinicalResponses({ appointmentId })
        const next = r.find((x) => x.id === currentResponse.id) ?? null
        setResponses(r)
        setCurrentResponse(next)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar avaliação')
    } finally {
      setSaving(false)
    }
  }

  if (!canViewClinical) {
    return (
      <Shell>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-300">
          Seu papel ({user?.role}) não tem permissão para acessar avaliações.
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Avaliação</div>
          <div className="text-sm text-zinc-400">
            <Link to="/schedule" className="text-indigo-300 hover:text-indigo-200">
              Voltar para agenda
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={() => reload(selectedFormId)}
          className="rounded-lg border border-zinc-800 px-3 py-2 text-sm font-medium hover:bg-zinc-900"
        >
          Atualizar
        </button>
      </div>

      {appointment && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm text-zinc-400">Atendimento</div>
          <div className="mt-1 text-sm text-zinc-200">
            {appointment.patientName} · {appointment.professionalName} · {appointment.serviceName}
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {new Date(appointment.startAt).toLocaleString()} — {new Date(appointment.endAt).toLocaleString()}
          </div>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block">
            <div className="text-xs font-medium text-zinc-300">Template</div>
            <select
              value={selectedFormId}
              onChange={(e) => setSelectedFormId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              {forms.length === 0 && <option value="">Nenhum template ativo</option>}
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end justify-between gap-2">
            <div className="text-xs text-zinc-400">
              {currentResponse ? `Status: ${currentResponse.status}` : 'Sem avaliação ainda'}
            </div>
            {isFinal && <div className="text-xs text-emerald-300">Finalizado (somente leitura)</div>}
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Anexos</div>
          <button
            type="button"
            onClick={async () => {
              setUploadError(null)
              try {
                const att = await listAttachments({ appointmentId })
                setAttachments(att)
              } catch (err) {
                setUploadError(err instanceof Error ? err.message : 'Falha ao carregar anexos')
              }
            }}
            className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs hover:bg-zinc-900"
          >
            Atualizar
          </button>
        </div>

        {uploadError && (
          <div className="mt-3 rounded-lg border border-red-900/40 bg-red-950/40 px-3 py-2 text-sm text-red-200">{uploadError}</div>
        )}

        <div className="mt-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <input
            type="file"
            accept="image/*,application/pdf"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file || !appointment) return
              setUploading(true)
              setUploadError(null)
              try {
                const dataBase64 = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader()
                  reader.onerror = () => reject(new Error('Falha ao ler arquivo'))
                  reader.onload = () => resolve(String(reader.result || ''))
                  reader.readAsDataURL(file)
                })
                await uploadAttachment({
                  appointmentId: appointment.id,
                  patientId: appointment.patientId,
                  filename: file.name,
                  mimeType: file.type || 'application/octet-stream',
                  dataBase64,
                })
                const att = await listAttachments({ appointmentId })
                setAttachments(att)
                e.target.value = ''
              } catch (err) {
                setUploadError(err instanceof Error ? err.message : 'Falha ao enviar anexo')
              } finally {
                setUploading(false)
              }
            }}
            className="block w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 file:mr-3 file:rounded-md file:border-0 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-100 hover:file:bg-zinc-700 disabled:opacity-60"
          />
          <div className="text-xs text-zinc-500">Máx. 10MB. Tipos: imagens e PDF.</div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
          <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
            <div className="col-span-6">Arquivo</div>
            <div className="col-span-3">Tipo</div>
            <div className="col-span-2">Data</div>
            <div className="col-span-1 text-right">Ações</div>
          </div>
          <div className="divide-y divide-zinc-900">
            {busy && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
            {!busy && attachments.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum anexo.</div>}
            {!busy &&
              attachments.map((a) => (
                <div key={a.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                  <div className="col-span-6 truncate text-zinc-100">{a.filename}</div>
                  <div className="col-span-3 truncate text-zinc-300">{a.mimeType}</div>
                  <div className="col-span-2 text-xs text-zinc-400">{new Date(a.createdAt).toLocaleString()}</div>
                  <div className="col-span-1 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        setUploadError(null)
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
                          setUploadError(err instanceof Error ? err.message : 'Falha ao baixar anexo')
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

      <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        {busy && <div className="text-sm text-zinc-400">Carregando…</div>}
        {!busy && !formDetail && <div className="text-sm text-zinc-400">Selecione um template.</div>}
        {!busy && formDetail && (
          <div className="space-y-3">
            {formDetail.fields.map((f) => {
              const v = answers[f.key]
              return (
                <label key={f.id} className="block">
                  <div className="text-xs font-medium text-zinc-300">
                    {f.label}
                    {f.required ? <span className="text-red-300"> *</span> : null}
                  </div>
                  {f.type === 'text' && (
                    <input
                      value={asString(v)}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      disabled={isFinal}
                      className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-60"
                    />
                  )}
                  {f.type === 'number' && (
                    <input
                      value={asNumber(v)}
                      onChange={(e) => {
                        const raw = e.target.value
                        setAnswers((prev) => ({ ...prev, [f.key]: raw === '' ? null : Number(raw) }))
                      }}
                      disabled={isFinal}
                      type="number"
                      className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-60"
                    />
                  )}
                  {f.type === 'select' && (
                    <select
                      value={asString(v)}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      disabled={isFinal}
                      className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-60"
                    >
                      <option value="">Selecione…</option>
                      {(f.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              )
            })}

            {!isFinal && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSave('draft')}
                  disabled={saving || !appointment || !selectedFormId}
                  className="rounded-lg border border-zinc-800 px-4 py-2 text-sm font-semibold hover:bg-zinc-900 disabled:opacity-60"
                >
                  {saving ? 'Salvando…' : 'Salvar rascunho'}
                </button>
                <button
                  type="button"
                  onClick={() => onSave('final')}
                  disabled={saving || !appointment || !selectedFormId}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  Finalizar
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {!busy && responses.length > 0 && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Avaliações deste atendimento</div>
          <div className="mt-2 space-y-2">
            {responses.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedFormId(r.formId)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-left text-sm hover:bg-zinc-900"
              >
                <div className="flex items-center justify-between">
                  <div className="truncate text-zinc-100">{r.formName}</div>
                  <div className="text-xs text-zinc-400">{r.status}</div>
                </div>
                <div className="mt-0.5 text-xs text-zinc-500">Atualizado em {new Date(r.updatedAt).toLocaleString()}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </Shell>
  )
}
