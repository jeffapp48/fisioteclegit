import { useEffect, useMemo, useState } from 'react'
import Shell from '@/components/Shell'
import {
  createClinicalForm,
  listClinicalForms,
  patchClinicalForm,
  type ClinicalFieldType,
  type ClinicalFormField,
  type ClinicalFormListItem,
} from '@/services/clinicalForms'
import { useAuthStore } from '@/stores/authStore'

function slugKey(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 60)
}

function parseOptions(input: string): string[] {
  return input
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.length > 0)
}

export default function ClinicalFormsPage() {
  const user = useAuthStore((s) => s.user)
  const canManage = user?.role === 'admin' || user?.role === 'gestor'

  const [items, setItems] = useState<ClinicalFormListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [fields, setFields] = useState<Array<ClinicalFormField & { optionsText?: string }>>([
    { key: 'dor', label: 'Nível de dor', type: 'number', required: false, order: 0 },
  ])
  const [creating, setCreating] = useState(false)

  const reload = async () => {
    setError(null)
    setLoading(true)
    try {
      const r = await listClinicalForms()
      setItems(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar formulários')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
  }, [])

  const activeCount = useMemo(() => items.filter((i) => i.isActive).length, [items])

  const onAddField = () => {
    setFields((prev) => {
      const nextOrder = prev.length
      return [...prev, { key: `campo_${nextOrder + 1}`, label: 'Novo campo', type: 'text', required: false, order: nextOrder }]
    })
  }

  const onUpdateField = (idx: number, patch: Partial<ClinicalFormField & { optionsText?: string }>) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)))
  }

  const onRemoveField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx).map((f, i) => ({ ...f, order: i })))
  }

  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-lg font-semibold">Formulários clínicos</div>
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
          Seu papel ({user?.role}) não tem permissão para criar/editar templates.
        </div>
      )}

      {canManage && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <div className="text-sm font-semibold">Criar template</div>
          <form
            className="mt-3 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              setError(null)
              try {
                const cleaned = fields.map((f, i) => {
                  const type = f.type as ClinicalFieldType
                  return {
                    key: slugKey(f.key || f.label || `campo_${i + 1}`) || `campo_${i + 1}`,
                    label: f.label.trim() || `Campo ${i + 1}`,
                    type,
                    required: Boolean(f.required),
                    options: type === 'select' ? parseOptions(f.optionsText ?? '') : undefined,
                    order: i,
                  }
                })
                const r = await createClinicalForm({
                  name,
                  description: description.trim() || undefined,
                  fields: cleaned,
                })
                setName('')
                setDescription('')
                setFields([{ key: 'dor', label: 'Nível de dor', type: 'number', required: false, order: 0 }])
                await reload()
                void r
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Falha ao criar template')
              } finally {
                setCreating(false)
              }
            }}
          >
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Nome</div>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </label>
              <label className="block">
                <div className="text-xs font-medium text-zinc-300">Descrição (opcional)</div>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </label>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Campos</div>
                <button type="button" onClick={onAddField} className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs hover:bg-zinc-900">
                  Adicionar campo
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {fields.map((f, idx) => (
                  <div key={idx} className="grid gap-2 md:grid-cols-12">
                    <input
                      value={f.label}
                      onChange={(e) => {
                        const label = e.target.value
                        onUpdateField(idx, { label, key: f.key?.trim() ? f.key : slugKey(label) })
                      }}
                      placeholder="Rótulo"
                      className="md:col-span-4 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                    />
                    <input
                      value={f.key}
                      onChange={(e) => onUpdateField(idx, { key: e.target.value })}
                      placeholder="Chave"
                      className="md:col-span-3 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                    />
                    <select
                      value={f.type}
                      onChange={(e) => onUpdateField(idx, { type: e.target.value as ClinicalFieldType })}
                      className="md:col-span-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                    >
                      <option value="text">texto</option>
                      <option value="number">número</option>
                      <option value="select">seleção</option>
                    </select>
                    <label className="md:col-span-2 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-300">
                      <input
                        type="checkbox"
                        checked={Boolean(f.required)}
                        onChange={(e) => onUpdateField(idx, { required: e.target.checked })}
                      />
                      Obrig.
                    </label>
                    <button
                      type="button"
                      onClick={() => onRemoveField(idx)}
                      className="md:col-span-1 rounded-lg border border-zinc-800 px-3 py-2 text-sm hover:bg-zinc-900"
                    >
                      ×
                    </button>
                    {f.type === 'select' && (
                      <input
                        value={f.optionsText ?? ''}
                        onChange={(e) => onUpdateField(idx, { optionsText: e.target.value })}
                        placeholder="Opções (separadas por vírgula)"
                        className="md:col-span-12 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? 'Criando…' : 'Criar template'}
            </button>
          </form>
        </div>
      )}

      {error && <div className="mt-4 rounded-xl border border-red-900/40 bg-red-950/40 p-4 text-sm text-red-200">{error}</div>}

      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
        <div className="grid grid-cols-12 bg-zinc-900/60 px-4 py-2 text-xs font-semibold text-zinc-300">
          <div className="col-span-8">Nome</div>
          <div className="col-span-3">Status</div>
          <div className="col-span-1 text-right">Ações</div>
        </div>
        <div className="divide-y divide-zinc-900">
          {loading && <div className="px-4 py-6 text-sm text-zinc-400">Carregando…</div>}
          {!loading && items.length === 0 && <div className="px-4 py-6 text-sm text-zinc-400">Nenhum template.</div>}
          {!loading &&
            items.map((f) => (
              <div key={f.id} className="grid grid-cols-12 items-center px-4 py-3 text-sm">
                <div className="col-span-8">
                  <div className="truncate text-zinc-100">{f.name}</div>
                  <div className="mt-0.5 truncate text-xs text-zinc-500">{f.description || '—'}</div>
                </div>
                <div className="col-span-3">
                  <span className={f.isActive ? 'text-emerald-300' : 'text-zinc-500'}>{f.isActive ? 'ativo' : 'inativo'}</span>
                </div>
                <div className="col-span-1 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        await patchClinicalForm(f.id, { isActive: !f.isActive })
                        await reload()
                      }}
                      className="rounded-lg border border-zinc-800 px-2 py-1 text-xs font-medium hover:bg-zinc-900"
                    >
                      {f.isActive ? 'Desativar' : 'Ativar'}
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
