import { useEffect, useState } from 'react'
import {
  createOptionPreset,
  deleteOptionPreset,
  fetchOptionPresets,
  updateOptionPreset,
  type OptionPreset,
} from '../api/optionPresets'
import { PageHeader } from '../components/admin/ui'
import { NoticeBanner } from '../components/NoticeBanner'
import { IconPlus, IconTrash } from '../components/icons'
import { useNotice } from '../hooks/useNotice'
import { ApiError } from '../lib/api'

const fieldClass =
  'w-full rounded-lg border border-border bg-white px-3 py-2.5 text-[0.9rem] text-admin-ink outline-none transition placeholder:text-muted-light focus:border-burgundy/40 focus:ring-2 focus:ring-burgundy/15'

export function OptionPresetsPage() {
  const { notice, showSuccess, showError, dismiss } = useNotice()
  const [presets, setPresets] = useState<OptionPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [optionName, setOptionName] = useState('Size')
  const [valuesText, setValuesText] = useState('')

  async function reload() {
    const data = await fetchOptionPresets()
    setPresets(data)
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const data = await fetchOptionPresets()
        if (!cancelled) setPresets(data)
      } catch (err) {
        if (!cancelled) {
          showError(
            err instanceof ApiError ? err.message : 'Failed to load presets.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, [])

  async function handleCreate() {
    const values = valuesText
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean)
    if (!name.trim() || !optionName.trim() || values.length === 0) {
      showError('Name, option name, and at least one value are required.')
      return
    }
    setSaving(true)
    try {
      await createOptionPreset({
        name: name.trim(),
        optionName: optionName.trim(),
        values,
        sortOrder: (presets.at(-1)?.sortOrder ?? 0) + 10,
      })
      setName('')
      setValuesText('')
      await reload()
      showSuccess('Preset created.')
    } catch (err) {
      showError(err instanceof ApiError ? err.message : 'Failed to create preset.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteOptionPreset(id)
      await reload()
      showSuccess('Preset deleted.')
    } catch (err) {
      showError(err instanceof ApiError ? err.message : 'Failed to delete preset.')
    }
  }

  async function handleUpdateValues(preset: OptionPreset, text: string) {
    const values = text
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean)
    if (values.length === 0) {
      showError('Keep at least one value.')
      return
    }
    try {
      await updateOptionPreset(preset.id, { values })
      await reload()
      showSuccess('Preset updated.')
    } catch (err) {
      showError(err instanceof ApiError ? err.message : 'Failed to update preset.')
    }
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <PageHeader
        title="Option presets"
        subtitle="Reusable Size, Colour, and custom option lists for product variants"
      />
      {notice ? <NoticeBanner notice={notice} onDismiss={dismiss} /> : null}

      <section className="mt-6 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <h2 className="text-[1.05rem] font-semibold text-admin-ink">Add preset</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[0.8rem] font-medium text-admin-ink">Name</span>
            <input
              className={fieldClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kids sizes"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[0.8rem] font-medium text-admin-ink">
              Option name
            </span>
            <input
              className={fieldClass}
              value={optionName}
              onChange={(e) => setOptionName(e.target.value)}
              placeholder="Size"
            />
          </label>
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[0.8rem] font-medium text-admin-ink">
              Values (comma or newline separated)
            </span>
            <textarea
              className={`${fieldClass} min-h-[5rem] resize-y`}
              value={valuesText}
              onChange={(e) => setValuesText(e.target.value)}
              placeholder="1Y, 2Y, 3Y, 4Y"
            />
          </label>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleCreate()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-burgundy px-3.5 py-2 text-[0.85rem] font-semibold text-white transition hover:bg-burgundy-dark disabled:opacity-60"
        >
          <IconPlus className="h-3.5 w-3.5" />
          {saving ? 'Saving…' : 'Create preset'}
        </button>
      </section>

      <section className="mt-6 space-y-3">
        {loading ? (
          <p className="text-[0.9rem] text-muted">Loading presets…</p>
        ) : presets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-10 text-center text-[0.9rem] text-muted">
            No presets yet.
          </p>
        ) : (
          presets.map((preset) => (
            <article
              key={preset.id}
              className="rounded-xl border border-border/60 bg-card p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-[0.95rem] font-semibold text-admin-ink">
                    {preset.name}
                  </h3>
                  <p className="text-[0.78rem] text-muted">
                    Fills option “{preset.optionName}”
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(preset.id)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-burgundy-soft transition hover:bg-accent-pink"
                  title="Delete preset"
                >
                  <IconTrash className="h-4 w-4" />
                </button>
              </div>
              <textarea
                className={`${fieldClass} mt-3 min-h-[4rem] resize-y`}
                defaultValue={preset.values.join(', ')}
                onBlur={(e) => {
                  const next = e.target.value
                  const current = preset.values.join(', ')
                  if (next.trim() !== current) {
                    void handleUpdateValues(preset, next)
                  }
                }}
              />
            </article>
          ))
        )}
      </section>
    </div>
  )
}
