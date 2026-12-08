import { useEffect, useMemo, useState } from 'react'
import {
  fetchOptionPresets,
  type OptionPreset,
} from '../../api/optionPresets'
import {
  buildVariantPrice,
  buildVariantSku,
  cartesianOptions,
  discountPercent,
  isOriginalPriceValid,
  optionFingerprint,
  syncLegacyOptionFields,
  type ColorGallery,
  type Product,
  type ProductOptionDef,
  type ProductType,
  type ProductVariant,
  type VariantOptions,
} from '../../data/store'
import { mediaThumbUrl } from '../../lib/mediaUrl'
import { IconImage, IconPlus, IconTrash } from '../icons'
import { MediaPickerModal } from '../media/MediaPickerModal'

const compactFieldClass =
  'w-full rounded-lg border border-border bg-white px-2.5 py-2 text-[0.85rem] text-admin-ink outline-none transition placeholder:text-muted-light focus:border-burgundy/40 focus:ring-2 focus:ring-burgundy/15'

const SUGGESTED_OPTION_NAMES = [
  'Size',
  'Colour',
  'Material',
  'Length',
  'Storage',
] as const

type VariantsPanelProps = {
  draft: Product
  onChange: <K extends keyof Product>(key: K, value: Product[K]) => void
  skuPrefix?: string
  /** variantId → inline price validation message */
  priceErrors?: Record<string, string>
}

function makeSimpleVariant(
  productId: string,
  seed?: Partial<ProductVariant>,
): ProductVariant {
  const sku = productId || seed?.sku || 'default'
  return syncLegacyOptionFields({
    id: seed?.id || sku,
    sku,
    options: {},
    size: '',
    color: '',
    price: seed?.price
      ? buildVariantPrice(seed.price.selling, seed.price.original)
      : buildVariantPrice(0),
    stock: seed?.stock ?? 0,
    isActive: seed?.isActive ?? true,
    ...(seed?.image ? { image: seed.image } : {}),
  })
}

function makeVariantFromOptions(
  productId: string,
  options: VariantOptions,
  seed?: Partial<ProductVariant>,
): ProductVariant {
  const sku = buildVariantSku(productId || 'product', options)
  return syncLegacyOptionFields({
    id: seed?.id || sku,
    sku: seed?.sku || sku,
    options: { ...options },
    size: '',
    color: '',
    price: seed?.price
      ? buildVariantPrice(seed.price.selling, seed.price.original)
      : buildVariantPrice(0),
    stock: seed?.stock ?? 0,
    isActive: seed?.isActive ?? true,
    ...(seed?.image ? { image: seed.image } : {}),
  })
}

function originalInputValue(original: number | undefined): string {
  return original != null && original > 0 ? String(original) : ''
}

export function VariantsPanel({
  draft,
  onChange,
  skuPrefix = '',
  priceErrors = {},
}: VariantsPanelProps) {
  const [presets, setPresets] = useState<OptionPreset[]>([])
  const [pickerVariantId, setPickerVariantId] = useState<string | null>(null)
  const [galleryColor, setGalleryColor] = useState<string | null>(null)
  const [customValueDraft, setCustomValueDraft] = useState<Record<string, string>>(
    {},
  )
  const [bulkSelling, setBulkSelling] = useState('')
  const [bulkOriginal, setBulkOriginal] = useState('')
  const [bulkError, setBulkError] = useState('')

  useEffect(() => {
    let cancelled = false
    void fetchOptionPresets()
      .then((data) => {
        if (!cancelled) setPresets(data)
      })
      .catch(() => {
        if (!cancelled) setPresets([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const colourOptionName = useMemo(() => {
    const found = draft.options.find(
      (o) =>
        o.name.toLowerCase() === 'colour' || o.name.toLowerCase() === 'color',
    )
    return found?.name ?? null
  }, [draft.options])

  const colourValues = useMemo(() => {
    if (!colourOptionName) return [] as string[]
    const fromOptions =
      draft.options.find((o) => o.name === colourOptionName)?.values ?? []
    const fromGalleries = draft.colorGalleries.map((g) => g.color)
    const seen = new Set<string>()
    const ordered: string[] = []
    for (const color of [...fromOptions, ...fromGalleries]) {
      if (!color || seen.has(color)) continue
      seen.add(color)
      ordered.push(color)
    }
    return ordered
  }, [colourOptionName, draft.options, draft.colorGalleries])

  function setProductType(next: ProductType) {
    if (next === draft.productType) return
    if (next === 'simple') {
      const seed = draft.variants[0]
      onChange('productType', 'simple')
      onChange('options', [])
      onChange('variants', [makeSimpleVariant(draft.id, seed)])
      onChange('colorGalleries', [])
      return
    }
    onChange('productType', 'variable')
    if (draft.options.length === 0) {
      onChange('options', [
        { name: 'Size', values: [] },
        { name: 'Colour', values: [] },
      ])
    }
    if (
      draft.variants.length === 1 &&
      Object.keys(draft.variants[0]?.options ?? {}).length === 0
    ) {
      onChange('variants', [])
    }
  }

  function setOptions(options: ProductOptionDef[]) {
    onChange('options', options)
  }

  function setVariants(variants: ProductVariant[]) {
    onChange(
      'variants',
      variants.map((v) => syncLegacyOptionFields(v)),
    )
  }

  function setGalleries(galleries: ColorGallery[]) {
    onChange('colorGalleries', galleries)
  }

  function updateOption(index: number, patch: Partial<ProductOptionDef>) {
    const next = draft.options.map((option, i) =>
      i === index ? { ...option, ...patch } : option,
    )
    setOptions(next)
  }

  function renameOption(index: number, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    const prev = draft.options[index]
    if (!prev || prev.name === trimmed) {
      updateOption(index, { name: trimmed })
      return
    }
    if (draft.options.some((o, i) => i !== index && o.name === trimmed)) return

    updateOption(index, { name: trimmed })
    setVariants(
      draft.variants.map((variant) => {
        if (!(prev.name in variant.options)) return variant
        const options = { ...variant.options }
        options[trimmed] = options[prev.name]!
        delete options[prev.name]
        return { ...variant, options }
      }),
    )
  }

  function addOption() {
    const used = new Set(draft.options.map((o) => o.name.toLowerCase()))
    const suggested =
      SUGGESTED_OPTION_NAMES.find((name) => !used.has(name.toLowerCase())) ??
      `Option ${draft.options.length + 1}`
    setOptions([...draft.options, { name: suggested, values: [] }])
  }

  function removeOption(index: number) {
    const removed = draft.options[index]
    if (!removed) return
    const nextOptions = draft.options.filter((_, i) => i !== index)
    setOptions(nextOptions)
    setVariants(
      draft.variants
        .map((variant) => {
          const options = { ...variant.options }
          delete options[removed.name]
          return { ...variant, options }
        })
        .filter((variant) => {
          if (nextOptions.length === 0) return false
          return nextOptions.every((opt) => variant.options[opt.name])
        }),
    )
    if (
      removed.name.toLowerCase() === 'colour' ||
      removed.name.toLowerCase() === 'color'
    ) {
      setGalleries([])
    }
  }

  function addOptionValue(index: number, value: string) {
    const trimmed = value.trim()
    if (!trimmed) return
    const option = draft.options[index]
    if (!option || option.values.includes(trimmed)) return
    updateOption(index, { values: [...option.values, trimmed] })
    setCustomValueDraft((prev) => ({ ...prev, [option.name]: '' }))
  }

  function removeOptionValue(index: number, value: string) {
    const option = draft.options[index]
    if (!option) return
    updateOption(index, {
      values: option.values.filter((entry) => entry !== value),
    })
    setVariants(
      draft.variants.filter((variant) => variant.options[option.name] !== value),
    )
    if (
      option.name.toLowerCase() === 'colour' ||
      option.name.toLowerCase() === 'color'
    ) {
      setGalleries(draft.colorGalleries.filter((g) => g.color !== value))
    }
  }

  function applyPreset(index: number, presetId: string) {
    const preset = presets.find((p) => p.id === presetId)
    const option = draft.options[index]
    if (!preset || !option) return
    const values = [...new Set([...option.values, ...preset.values])]
    updateOption(index, {
      name: option.name || preset.optionName,
      values,
    })
  }

  function generateMissingVariants() {
    if (draft.options.some((o) => o.values.length === 0)) return
    const combos = cartesianOptions(draft.options)
    const existing = new Map(
      draft.variants.map((v) => [optionFingerprint(v.options), v]),
    )
    const template = draft.variants[0]
    const next = combos.map((options) => {
      const key = optionFingerprint(options)
      return existing.get(key) ?? makeVariantFromOptions(draft.id, options, template)
    })
    setVariants(next)

    if (colourOptionName) {
      const colours = draft.options.find((o) => o.name === colourOptionName)?.values ?? []
      const galleryMap = new Map(draft.colorGalleries.map((g) => [g.color, g]))
      setGalleries(
        colours.map(
          (color) => galleryMap.get(color) ?? { color, images: [] },
        ),
      )
    }
  }

  function addManualVariant() {
    if (draft.options.some((o) => o.values.length === 0)) return
    const combo = Object.fromEntries(
      draft.options.map((o) => [o.name, o.values[0]!]),
    ) as VariantOptions
    const fingerprint = optionFingerprint(combo)
    if (draft.variants.some((v) => optionFingerprint(v.options) === fingerprint)) {
      return
    }
    setVariants([
      ...draft.variants,
      makeVariantFromOptions(draft.id, combo, draft.variants[0]),
    ])
  }

  function updateVariant(id: string, patch: Partial<ProductVariant>) {
    setVariants(
      draft.variants.map((v) =>
        v.id === id ? syncLegacyOptionFields({ ...v, ...patch }) : v,
      ),
    )
  }

  function updateVariantOption(id: string, optionName: string, value: string) {
    const variant = draft.variants.find((v) => v.id === id)
    if (!variant) return
    const options = { ...variant.options, [optionName]: value }
    const fingerprint = optionFingerprint(options)
    if (
      draft.variants.some(
        (v) => v.id !== id && optionFingerprint(v.options) === fingerprint,
      )
    ) {
      return
    }
    updateVariant(id, {
      options,
      sku: buildVariantSku(draft.id || 'product', options),
      id: buildVariantSku(draft.id || 'product', options),
    })
  }

  function updateSellingPrice(id: string, value: string) {
    const num = Number(value)
    const variant = draft.variants.find((v) => v.id === id)
    if (!variant) return
    updateVariant(id, {
      price: buildVariantPrice(
        Number.isFinite(num) ? Math.max(0, num) : 0,
        variant.price.original,
      ),
    })
  }

  function updateOriginalPrice(id: string, value: string) {
    const variant = draft.variants.find((v) => v.id === id)
    if (!variant) return
    const trimmed = value.trim()
    if (!trimmed) {
      updateVariant(id, {
        price: buildVariantPrice(variant.price.selling, null),
      })
      return
    }
    const num = Number(trimmed)
    updateVariant(id, {
      price: buildVariantPrice(
        variant.price.selling,
        Number.isFinite(num) ? num : null,
      ),
    })
  }

  function applyBulkPricing() {
    setBulkError('')
    if (draft.variants.length === 0) return
    const selling = Number(bulkSelling)
    if (!Number.isFinite(selling) || selling < 0) {
      setBulkError('Enter a valid selling price to apply.')
      return
    }
    const originalTrimmed = bulkOriginal.trim()
    let original: number | null = null
    if (originalTrimmed) {
      const parsed = Number(originalTrimmed)
      if (!Number.isFinite(parsed) || parsed < 0) {
        setBulkError('Original price must be a non-negative number.')
        return
      }
      if (parsed < selling) {
        setBulkError('Original price must be ≥ selling price.')
        return
      }
      original = parsed > 0 ? parsed : null
    }
    const price = buildVariantPrice(selling, original)
    setVariants(draft.variants.map((variant) => ({ ...variant, price })))
  }

  function removeVariant(id: string) {
    setVariants(draft.variants.filter((v) => v.id !== id))
  }

  function galleryImages(color: string): string[] {
    return draft.colorGalleries.find((g) => g.color === color)?.images ?? []
  }

  function setGalleryImages(color: string, images: string[]) {
    const existing = draft.colorGalleries.find((g) => g.color === color)
    if (existing) {
      setGalleries(
        draft.colorGalleries.map((g) =>
          g.color === color ? { ...g, images } : g,
        ),
      )
    } else {
      setGalleries([...draft.colorGalleries, { color, images }])
    }
  }

  function handleMediaSelect(url: string) {
    if (pickerVariantId) {
      updateVariant(pickerVariantId, { image: url })
      setPickerVariantId(null)
      return
    }
    if (galleryColor) {
      const images = galleryImages(galleryColor)
      if (!images.includes(url)) setGalleryImages(galleryColor, [...images, url])
      setGalleryColor(null)
    }
  }

  // Keep unused skuPrefix referenced for future SKU helpers in parent flows.
  void skuPrefix

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.05rem] font-semibold text-admin-ink">Variants</h2>
          <p className="mt-0.5 text-[0.82rem] text-muted">
            Choose a simple product or configure options like Size, Colour, Material,
            Length, or Storage.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-border bg-white p-1">
          {([
            ['simple', 'Simple'],
            ['variable', 'Variable'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setProductType(value)}
              className={[
                'rounded-md px-3 py-1.5 text-[0.8rem] font-medium transition',
                draft.productType === value
                  ? 'bg-burgundy text-white'
                  : 'text-muted hover:text-admin-ink',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {draft.productType === 'simple' ? (
        <SimpleVariantEditor
          variant={draft.variants[0] ?? makeSimpleVariant(draft.id)}
          onChange={(variant) => setVariants([variant])}
          onPickImage={() =>
            setPickerVariantId(
              draft.variants[0]?.id || makeSimpleVariant(draft.id).id,
            )
          }
          priceError={
            draft.variants[0]
              ? priceErrors[draft.variants[0].id]
              : undefined
          }
        />
      ) : (
        <>
          <section className="space-y-3 rounded-xl border border-border/70 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[0.95rem] font-semibold text-admin-ink">
                  Options
                </h3>
                <p className="text-[0.78rem] text-muted">
                  Add attributes, then generate sellable combinations.
                </p>
              </div>
              <button
                type="button"
                onClick={addOption}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[0.8rem] font-medium text-admin-ink transition hover:bg-admin-bg"
              >
                <IconPlus className="h-3.5 w-3.5" />
                Add option
              </button>
            </div>

            {draft.options.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-[0.82rem] text-muted">
                No options yet. Add Size, Colour, or any custom attribute.
              </p>
            ) : (
              <div className="space-y-4">
                {draft.options.map((option, index) => (
                  <div
                    key={`${option.name}-${index}`}
                    className="rounded-lg border border-border/60 bg-admin-bg/30 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className={`${compactFieldClass} max-w-[10rem] font-medium`}
                        value={option.name}
                        onChange={(e) =>
                          updateOption(index, { name: e.target.value })
                        }
                        onBlur={(e) => renameOption(index, e.target.value)}
                        placeholder="Option name"
                      />
                      <select
                        className={`${compactFieldClass} max-w-[14rem]`}
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) applyPreset(index, e.target.value)
                          e.target.value = ''
                        }}
                      >
                        <option value="">Apply preset…</option>
                        {presets.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeOption(index)}
                        className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-burgundy-soft transition hover:bg-accent-pink"
                        title="Remove option"
                      >
                        <IconTrash className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {option.values.map((value) => (
                        <span
                          key={value}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[0.75rem] text-admin-ink ring-1 ring-border"
                        >
                          {value}
                          <button
                            type="button"
                            onClick={() => removeOptionValue(index, value)}
                            className="text-muted hover:text-burgundy"
                            aria-label={`Remove ${value}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        className={`${compactFieldClass} max-w-[12rem]`}
                        value={customValueDraft[option.name] ?? ''}
                        onChange={(e) =>
                          setCustomValueDraft((prev) => ({
                            ...prev,
                            [option.name]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            addOptionValue(
                              index,
                              customValueDraft[option.name] ?? '',
                            )
                          }
                        }}
                        placeholder="Custom value"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          addOptionValue(
                            index,
                            customValueDraft[option.name] ?? '',
                          )
                        }
                        className="rounded-lg bg-accent-pink px-3 py-2 text-[0.78rem] font-medium text-burgundy transition hover:bg-accent-pink-deep"
                      >
                        Add value
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={generateMissingVariants}
                disabled={
                  draft.options.length === 0 ||
                  draft.options.some((o) => o.values.length === 0)
                }
                className="rounded-lg bg-burgundy px-3.5 py-2 text-[0.82rem] font-semibold text-white transition hover:bg-burgundy-dark disabled:opacity-50"
              >
                Generate combinations
              </button>
              <button
                type="button"
                onClick={addManualVariant}
                disabled={
                  draft.options.length === 0 ||
                  draft.options.some((o) => o.values.length === 0)
                }
                className="rounded-lg border border-border px-3.5 py-2 text-[0.82rem] font-medium text-admin-ink transition hover:bg-admin-bg disabled:opacity-50"
              >
                Add variant
              </button>
            </div>
          </section>

          {colourOptionName && colourValues.length > 0 ? (
            <section className="space-y-3 rounded-xl border border-border/70 bg-white p-4 sm:p-5">
              <h3 className="text-[0.95rem] font-semibold text-admin-ink">
                Colour images
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {colourValues.map((color) => {
                  const images = galleryImages(color)
                  return (
                    <div
                      key={color}
                      className="rounded-lg border border-border/60 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[0.85rem] font-medium text-admin-ink">
                          {color}
                        </p>
                        <button
                          type="button"
                          onClick={() => setGalleryColor(color)}
                          className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-burgundy"
                        >
                          <IconImage className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {images.map((url, index) => (
                          <div key={`${url}-${index}`} className="relative h-14 w-14">
                            <img
                              src={mediaThumbUrl(url, 120)}
                              alt=""
                              className="h-full w-full rounded-md object-cover ring-1 ring-border"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setGalleryImages(
                                  color,
                                  images.filter((_, i) => i !== index),
                                )
                              }
                              className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-admin-ink/70 text-[0.65rem] text-white"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {images.length === 0 ? (
                          <p className="text-[0.75rem] text-muted">No images</p>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-xl border border-border/70 bg-white">
            <div className="border-b border-border/60 px-4 py-3 sm:px-5">
              <h3 className="text-[0.95rem] font-semibold text-admin-ink">
                Variant rows
              </h3>
              <p className="text-[0.78rem] text-muted">
                Set selling price, optional original price, stock, SKU, and image per
                combination.
              </p>
              {draft.variants.length > 0 ? (
                <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-admin-bg/40 p-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[0.72rem] font-medium text-muted">
                      Bulk selling (₹)
                    </span>
                    <input
                      type="number"
                      min={0}
                      className={`${compactFieldClass} w-28`}
                      value={bulkSelling}
                      onChange={(e) => setBulkSelling(e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[0.72rem] font-medium text-muted">
                      Bulk original (₹)
                    </span>
                    <input
                      type="number"
                      min={0}
                      className={`${compactFieldClass} w-28`}
                      value={bulkOriginal}
                      onChange={(e) => setBulkOriginal(e.target.value)}
                      placeholder="Optional"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={applyBulkPricing}
                    className="rounded-lg bg-burgundy px-3 py-2 text-[0.78rem] font-semibold text-white transition hover:bg-burgundy-dark"
                  >
                    Apply to all
                  </button>
                  {bulkError ? (
                    <p className="w-full text-[0.78rem] text-burgundy-soft" role="alert">
                      {bulkError}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            {draft.variants.length === 0 ? (
              <p className="px-5 py-10 text-center text-[0.85rem] text-muted">
                No variants yet. Add option values and generate combinations.
              </p>
            ) : (
              <div className="overflow-x-auto p-4 sm:p-5">
                <table className="w-full min-w-[760px] text-left text-[0.85rem]">
                  <thead>
                    <tr className="text-[0.68rem] tracking-[0.08em] text-muted-light uppercase">
                      {draft.options.map((option) => (
                        <th key={option.name} className="pb-2 pr-2 font-medium">
                          {option.name}
                        </th>
                      ))}
                      <th className="pb-2 pr-2 font-medium">Selling (₹)</th>
                      <th className="pb-2 pr-2 font-medium">Original (₹)</th>
                      <th className="pb-2 pr-2 font-medium">Discount</th>
                      <th className="pb-2 pr-2 font-medium">Stock</th>
                      <th className="pb-2 pr-2 font-medium">SKU</th>
                      <th className="pb-2 pr-2 font-medium">Image</th>
                      <th className="pb-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.variants.map((variant) => {
                      const discount = discountPercent(variant.price)
                      const rowError = priceErrors[variant.id]
                      return (
                        <tr key={variant.id} className="border-t border-border/50">
                          {draft.options.map((option) => (
                            <td key={option.name} className="py-2 pr-2 align-top">
                              <select
                                className={`${compactFieldClass} min-w-[5.5rem]`}
                                value={variant.options[option.name] ?? ''}
                                onChange={(e) =>
                                  updateVariantOption(
                                    variant.id,
                                    option.name,
                                    e.target.value,
                                  )
                                }
                              >
                                {option.values.map((value) => (
                                  <option key={value} value={value}>
                                    {value}
                                  </option>
                                ))}
                              </select>
                            </td>
                          ))}
                          <td className="py-2 pr-2 align-top">
                            <input
                              type="number"
                              min={0}
                              className={`${compactFieldClass} w-24`}
                              value={variant.price.selling}
                              onChange={(e) =>
                                updateSellingPrice(variant.id, e.target.value)
                              }
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <input
                              type="number"
                              min={0}
                              className={`${compactFieldClass} w-24 ${
                                !isOriginalPriceValid(variant.price) || rowError
                                  ? 'border-burgundy-soft'
                                  : ''
                              }`}
                              value={originalInputValue(variant.price.original)}
                              onChange={(e) =>
                                updateOriginalPrice(variant.id, e.target.value)
                              }
                              placeholder="Optional"
                            />
                            {rowError ? (
                              <p className="mt-1 max-w-[8rem] text-[0.7rem] text-burgundy-soft">
                                {rowError}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <span className="text-[0.8rem] text-muted">
                              {discount != null ? `${discount}%` : '—'}
                            </span>
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <input
                              type="number"
                              min={0}
                              className={`${compactFieldClass} w-20`}
                              value={variant.stock}
                              onChange={(e) =>
                                updateVariant(variant.id, {
                                  stock: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <input
                              className={compactFieldClass}
                              value={variant.sku}
                              onChange={(e) =>
                                updateVariant(variant.id, {
                                  sku: e.target.value,
                                  id: e.target.value || variant.id,
                                })
                              }
                              placeholder="SKU"
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <button
                              type="button"
                              onClick={() => setPickerVariantId(variant.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-[0.75rem] text-admin-ink hover:bg-admin-bg"
                            >
                              <IconImage className="h-3.5 w-3.5 text-muted" />
                              {variant.image ? 'Change' : 'Add'}
                            </button>
                          </td>
                          <td className="py-2 align-top">
                            <button
                              type="button"
                              onClick={() => removeVariant(variant.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-burgundy-soft transition hover:bg-accent-pink"
                              title="Remove variant"
                            >
                              <IconTrash className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <MediaPickerModal
        open={pickerVariantId !== null || galleryColor !== null}
        selectedUrl=""
        onClose={() => {
          setPickerVariantId(null)
          setGalleryColor(null)
        }}
        onSelect={handleMediaSelect}
      />
    </div>
  )
}

function SimpleVariantEditor({
  variant,
  onChange,
  onPickImage,
  priceError,
}: {
  variant: ProductVariant
  onChange: (variant: ProductVariant) => void
  onPickImage: () => void
  priceError?: string
}) {
  const discount = discountPercent(variant.price)

  return (
    <section className="space-y-4 rounded-xl border border-border/70 bg-white p-4 sm:p-5">
      <p className="text-[0.82rem] text-muted">
        One default sellable variant is kept internally so cart, inventory, and
        checkout stay unchanged.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[0.8rem] font-medium text-admin-ink">
            Selling price (₹)
          </span>
          <input
            type="number"
            min={0}
            className={compactFieldClass}
            value={variant.price.selling}
            onChange={(e) =>
              onChange({
                ...variant,
                price: buildVariantPrice(
                  Math.max(0, Number(e.target.value) || 0),
                  variant.price.original,
                ),
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[0.8rem] font-medium text-admin-ink">
            Original price (₹, optional)
          </span>
          <input
            type="number"
            min={0}
            className={`${compactFieldClass} ${
              !isOriginalPriceValid(variant.price) || priceError
                ? 'border-burgundy-soft'
                : ''
            }`}
            value={originalInputValue(variant.price.original)}
            onChange={(e) => {
              const trimmed = e.target.value.trim()
              if (!trimmed) {
                onChange({
                  ...variant,
                  price: buildVariantPrice(variant.price.selling, null),
                })
                return
              }
              const num = Number(trimmed)
              onChange({
                ...variant,
                price: buildVariantPrice(
                  variant.price.selling,
                  Number.isFinite(num) ? num : null,
                ),
              })
            }}
            placeholder="Leave blank for no compare-at"
          />
          {priceError ? (
            <span className="text-[0.75rem] text-burgundy-soft">{priceError}</span>
          ) : discount != null ? (
            <span className="text-[0.75rem] text-muted">{discount}% off</span>
          ) : null}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[0.8rem] font-medium text-admin-ink">Stock</span>
          <input
            type="number"
            min={0}
            className={compactFieldClass}
            value={variant.stock}
            onChange={(e) =>
              onChange({
                ...variant,
                stock: Math.max(0, Number(e.target.value) || 0),
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[0.8rem] font-medium text-admin-ink">SKU</span>
          <input
            className={compactFieldClass}
            value={variant.sku}
            onChange={(e) =>
              onChange({
                ...variant,
                sku: e.target.value,
                id: e.target.value || variant.id,
              })
            }
            placeholder="Optional SKU"
          />
        </label>
      </div>
      <div>
        <button
          type="button"
          onClick={onPickImage}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[0.82rem] font-medium text-admin-ink transition hover:bg-admin-bg"
        >
          <IconImage className="h-3.5 w-3.5 text-muted" />
          {variant.image ? 'Change variant image' : 'Add variant image'}
        </button>
        {variant.image ? (
          <img
            src={mediaThumbUrl(variant.image, 160)}
            alt=""
            className="mt-3 h-20 w-20 rounded-lg object-cover ring-1 ring-border"
          />
        ) : null}
      </div>
    </section>
  )
}
