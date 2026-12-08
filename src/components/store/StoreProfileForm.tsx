import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  DEFAULT_STORE_PROFILE,
  fetchStoreProfile,
  updateStoreProfile,
  type StoreProfile,
} from '../../api/store'
import { ApiError } from '../../lib/api'
import { mediaThumbUrl } from '../../lib/mediaUrl'
import { homeFieldClass, homeLabelClass } from '../home/homeUi'
import { MediaPickerModal } from '../media/MediaPickerModal'

type StoreProfileFormProps = {
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

const TEXT_KEYS = [
  'name',
  'subtitle',
  'footerLine',
  'browserTitle',
  'collectionsTitle',
  'collectionsSubtitle',
  'collectionsCta',
  'bestSellersTitle',
  'bestSellersSubtitle',
  'bestSellersCta',
  'instagramTitle',
  'instagramSubtitle',
  'instagramCta',
  'questionTitle',
  'questionBody',
  'questionCta',
  'shopSubtitle',
  'shopHelpTitle',
  'shopHelpBody',
  'shopHelpCta',
  'whatsappNumber',
  'whatsappDisplay',
  'instagramHandle',
  'instagramUrl',
  'email',
  'whatsappGreeting',
  'skuPrefix',
] as const satisfies readonly (keyof StoreProfile)[]

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/

const COLOR_FIELDS = [
  {
    key: 'brandColor',
    label: 'Primary',
    hint: 'Buttons, links, prices, and the announcement bar.',
  },
  {
    key: 'brandColorDark',
    label: 'Primary hover',
    hint: 'Used when a primary button is hovered.',
  },
  {
    key: 'backgroundColor',
    label: 'Page background',
    hint: 'The main background behind the store.',
  },
  {
    key: 'accentColor',
    label: 'Soft fill',
    hint: 'Image wells, the active menu item, and highlights.',
  },
  {
    key: 'accentSoftColor',
    label: 'Panels',
    hint: 'Footer, notes, and other soft panels.',
  },
  {
    key: 'borderColor',
    label: 'Borders',
    hint: 'Dividers, cards, and form borders.',
  },
  {
    key: 'inkColor',
    label: 'Product ink',
    hint: 'Product and collection titles, and their buttons.',
  },
] as const satisfies readonly {
  key: keyof StoreProfile
  label: string
  hint: string
}[]

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
      <h2 className="text-[1.05rem] font-semibold text-admin-ink">{title}</h2>
      {hint ? <p className="mt-1 text-[0.85rem] text-muted">{hint}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

function Field({
  label,
  value,
  onChange,
  hint,
  multiline,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  multiline?: boolean
  required?: boolean
}) {
  const className = `${homeFieldClass} mt-1.5`
  return (
    <label className="block">
      <span className={homeLabelClass}>
        {label}
        {required ? <span className="text-burgundy"> *</span> : null}
      </span>
      {multiline ? (
        <textarea
          className={`${className} min-h-24 resize-y`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          className={className}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? <p className="mt-1.5 text-[0.78rem] text-muted">{hint}</p> : null}
    </label>
  )
}

function ColorField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  hint: string
}) {
  const picker = HEX_COLOR.test(value) ? value.toLowerCase() : '#a02c68'
  return (
    <label className="block">
      <span className={homeLabelClass}>{label}</span>
      <div className="mt-1.5 flex items-center gap-3">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={picker}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
          className="h-11 w-14 cursor-pointer rounded-lg border border-border bg-white p-1"
        />
        <input
          className={`${homeFieldClass} font-mono`}
          value={value}
          spellCheck={false}
          maxLength={7}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <p className="mt-1.5 text-[0.78rem] text-muted">{hint}</p>
    </label>
  )
}

export function StoreProfileForm({ onSuccess, onError }: StoreProfileFormProps) {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [profile, setProfile] = useState<StoreProfile>(DEFAULT_STORE_PROFILE)
  const [formKey, setFormKey] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)

  function applyProfile(next: StoreProfile) {
    const saved: StoreProfile = { ...DEFAULT_STORE_PROFILE, ...next }
    for (const field of COLOR_FIELDS) {
      const value = String(saved[field.key] ?? '').trim()
      saved[field.key] = HEX_COLOR.test(value)
        ? value.toLowerCase()
        : String(DEFAULT_STORE_PROFILE[field.key]).toLowerCase()
    }
    setProfile(saved)
    setFormKey((key) => key + 1)
  }

  async function load() {
    setLoading(true)
    setLoadError('')
    try {
      applyProfile(await fetchStoreProfile())
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to load store profile.'
      setLoadError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function setField<K extends (typeof TEXT_KEYS)[number]>(key: K, value: string) {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  function buildPayload(): StoreProfile | null {
    const next: StoreProfile = { ...profile, logoUrl: profile.logoUrl.trim() }
    for (const key of TEXT_KEYS) {
      next[key] = profile[key].trim()
    }

    if (!next.name) {
      setFormError('Store name is required.')
      return null
    }
    if (!next.browserTitle) {
      setFormError('Browser title is required.')
      return null
    }
    if (next.logoUrl && !/^https?:\/\//i.test(next.logoUrl)) {
      setFormError('Logo must be an image from the media library.')
      return null
    }
    if (!/^\d{8,15}$/.test(next.whatsappNumber)) {
      setFormError('WhatsApp number must be 8–15 digits, with country code and no spaces.')
      return null
    }
    if (!next.whatsappDisplay) {
      setFormError('WhatsApp display text is required.')
      return null
    }
    if (!next.instagramHandle) {
      setFormError('Instagram handle is required.')
      return null
    }
    if (!/^https?:\/\//i.test(next.instagramUrl)) {
      setFormError('Instagram URL must start with http:// or https://.')
      return null
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) {
      setFormError('Enter a valid email address.')
      return null
    }
    for (const field of COLOR_FIELDS) {
      const value = String(next[field.key]).trim().toLowerCase()
      if (!HEX_COLOR.test(value)) {
        setFormError(`${field.label} must be a hex color like #A02C68.`)
        return null
      }
      next[field.key] = value
    }

    const requiredText: { key: keyof StoreProfile; label: string }[] = [
      { key: 'collectionsTitle', label: 'Collections title' },
      { key: 'collectionsCta', label: 'Collections button' },
      { key: 'bestSellersTitle', label: 'Best sellers title' },
      { key: 'bestSellersCta', label: 'Best sellers button' },
      { key: 'instagramTitle', label: 'Instagram title' },
      { key: 'instagramCta', label: 'Instagram button' },
      { key: 'questionTitle', label: 'Question heading' },
      { key: 'questionCta', label: 'Question button' },
      { key: 'shopHelpTitle', label: 'Shop help heading' },
      { key: 'shopHelpCta', label: 'Shop help button' },
    ]
    for (const field of requiredText) {
      if (!String(next[field.key]).trim()) {
        setFormError(`${field.label} is required.`)
        return null
      }
    }

    setFormError('')
    return next
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload = buildPayload()
    if (!payload) return

    setSaving(true)
    setFormError('')
    try {
      applyProfile(await updateStoreProfile(payload))
      onSuccess('Store profile saved.')
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to save store profile.'
      setFormError(message)
      onError(message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="mt-6 space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-border/40" />
        ))}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mt-6 rounded-xl border border-burgundy/20 bg-attention-bg px-4 py-5">
        <p className="text-[0.9rem] text-burgundy-soft" role="alert">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 text-[0.85rem] font-semibold text-burgundy transition hover:text-burgundy-dark"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <>
      <form key={formKey} onSubmit={handleSubmit} className="mt-6 max-w-3xl space-y-5">
        {formError ? (
          <p className="text-[0.9rem] text-burgundy-soft" role="alert">
            {formError}
          </p>
        ) : null}

        <Section
          title="Brand"
          hint="Header and footer share this logo, name, and subtitle."
        >
          <div className="flex flex-wrap items-center gap-4">
            {profile.logoUrl ? (
              <img
                src={mediaThumbUrl(profile.logoUrl, 160)}
                alt=""
                className="h-16 w-16 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-admin-bg text-[0.7rem] text-muted ring-1 ring-border">
                Default
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="rounded-lg bg-burgundy px-3 py-2 text-[0.85rem] font-semibold text-white transition hover:bg-burgundy-dark"
              >
                {profile.logoUrl ? 'Change logo' : 'Choose logo'}
              </button>
              {profile.logoUrl ? (
                <button
                  type="button"
                  onClick={() => setProfile((current) => ({ ...current, logoUrl: '' }))}
                  className="rounded-lg px-3 py-2 text-[0.85rem] font-semibold text-muted ring-1 ring-border transition hover:text-admin-ink"
                >
                  Use built-in logo
                </button>
              ) : null}
            </div>
          </div>
          <p className="text-[0.78rem] text-muted">
            Leave this unset to keep the logo shipped with the storefront.
          </p>
          <Field
            label="Store name"
            required
            value={profile.name}
            onChange={(value) => setField('name', value)}
            hint="Shown beside the logo in the header, footer, and copyright line."
          />
          <Field
            label="Subtitle"
            multiline
            value={profile.subtitle}
            onChange={(value) => setField('subtitle', value)}
            hint="Shown under the name in the footer, and used as the site description."
          />
          <Field
            label="Footer line"
            value={profile.footerLine}
            onChange={(value) => setField('footerLine', value)}
            hint="Short line at the bottom of the footer, next to the copyright."
          />
          <Field
            label="Browser title"
            required
            value={profile.browserTitle}
            onChange={(value) => setField('browserTitle', value)}
            hint={`The home tab reads “${profile.name || 'Store name'} | ${profile.browserTitle || 'Browser title'}”.`}
          />
          <Field
            label="SKU / product ID prefix"
            value={profile.skuPrefix}
            onChange={(value) => setField('skuPrefix', value)}
            hint='Optional prefix for new product IDs (e.g. "bp" → bp-rose-dress). Leave blank for no prefix. Existing products keep their IDs.'
          />
        </Section>

        <Section
          title="Colors"
          hint="Saved colors show on the website after a refresh. No rebuild is required."
        >
          <div className="flex overflow-hidden rounded-xl border border-border">
            {COLOR_FIELDS.map((field) => (
              <span
                key={field.key}
                className="h-8 flex-1"
                style={{ backgroundColor: HEX_COLOR.test(profile[field.key]) ? profile[field.key] : '#E5E7EB' }}
                title={field.label}
              />
            ))}
          </div>
          {COLOR_FIELDS.map((field) => (
            <ColorField
              key={field.key}
              label={field.label}
              hint={field.hint}
              value={profile[field.key]}
              onChange={(value) =>
                setProfile((current) => ({ ...current, [field.key]: value }))
              }
            />
          ))}
        </Section>

        <Section title="Home text" hint="Headings and buttons on the home page.">
          <Field
            label="Collections title"
            required
            value={profile.collectionsTitle}
            onChange={(value) => setField('collectionsTitle', value)}
          />
          <Field
            label="Collections subtitle"
            multiline
            value={profile.collectionsSubtitle}
            onChange={(value) => setField('collectionsSubtitle', value)}
          />
          <Field
            label="Collections button"
            required
            value={profile.collectionsCta}
            onChange={(value) => setField('collectionsCta', value)}
          />
          <Field
            label="Best sellers title"
            required
            value={profile.bestSellersTitle}
            onChange={(value) => setField('bestSellersTitle', value)}
          />
          <Field
            label="Best sellers subtitle"
            multiline
            value={profile.bestSellersSubtitle}
            onChange={(value) => setField('bestSellersSubtitle', value)}
          />
          <Field
            label="Best sellers button"
            required
            value={profile.bestSellersCta}
            onChange={(value) => setField('bestSellersCta', value)}
          />
          <Field
            label="Instagram title"
            required
            value={profile.instagramTitle}
            onChange={(value) => setField('instagramTitle', value)}
          />
          <Field
            label="Instagram subtitle"
            multiline
            value={profile.instagramSubtitle}
            onChange={(value) => setField('instagramSubtitle', value)}
            hint="Write the full line. It does not insert the handle on its own."
          />
          <Field
            label="Instagram button"
            required
            value={profile.instagramCta}
            onChange={(value) => setField('instagramCta', value)}
          />
          <Field
            label="Question heading"
            required
            value={profile.questionTitle}
            onChange={(value) => setField('questionTitle', value)}
          />
          <Field
            label="Question text"
            multiline
            value={profile.questionBody}
            onChange={(value) => setField('questionBody', value)}
          />
          <Field
            label="Question button"
            required
            value={profile.questionCta}
            onChange={(value) => setField('questionCta', value)}
          />
        </Section>

        <Section title="Shop page">
          <Field
            label="Collections subtitle"
            multiline
            value={profile.shopSubtitle}
            onChange={(value) => setField('shopSubtitle', value)}
            hint="Shown on the shop page when no single collection is selected."
          />
          <Field
            label="Help heading"
            required
            value={profile.shopHelpTitle}
            onChange={(value) => setField('shopHelpTitle', value)}
          />
          <Field
            label="Help text"
            multiline
            value={profile.shopHelpBody}
            onChange={(value) => setField('shopHelpBody', value)}
          />
          <Field
            label="Help button"
            required
            value={profile.shopHelpCta}
            onChange={(value) => setField('shopHelpCta', value)}
          />
        </Section>

        <Section
          title="Contact"
          hint="Used in the footer, contact page, and WhatsApp buttons."
        >
          <Field
            label="WhatsApp number"
            required
            value={profile.whatsappNumber}
            onChange={(value) => setField('whatsappNumber', value)}
            hint="Country code plus number, digits only. Example: 919121581387."
          />
          <Field
            label="WhatsApp display"
            required
            value={profile.whatsappDisplay}
            onChange={(value) => setField('whatsappDisplay', value)}
            hint="How the number is written for shoppers, for example +91 91215 81387."
          />
          <Field
            label="WhatsApp greeting"
            value={profile.whatsappGreeting}
            onChange={(value) => setField('whatsappGreeting', value)}
            hint="Placed at the start of prefilled chat messages."
          />
          <Field
            label="Instagram handle"
            required
            value={profile.instagramHandle}
            onChange={(value) => setField('instagramHandle', value)}
          />
          <Field
            label="Instagram URL"
            required
            value={profile.instagramUrl}
            onChange={(value) => setField('instagramUrl', value)}
          />
          <Field
            label="Email"
            required
            value={profile.email}
            onChange={(value) => setField('email', value)}
          />
        </Section>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-burgundy px-4 py-2.5 text-[0.88rem] font-semibold text-white transition hover:bg-burgundy-dark disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>

      <MediaPickerModal
        open={pickerOpen}
        selectedUrl={profile.logoUrl}
        accept="image"
        hint="Square images work best. The header and footer crop the logo into a circle."
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          setProfile((current) => ({ ...current, logoUrl: url }))
          setPickerOpen(false)
        }}
      />
    </>
  )
}
