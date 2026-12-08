import { categories, type Category } from './categories'

export type ProductPrice = {
  selling: number
  /** Optional compare-at price. Omit when unset — never send 0 as a stand-in. */
  original?: number
  currency: string
}

export function discountPercent(price: ProductPrice): number | null {
  if (
    price.original == null ||
    !Number.isFinite(price.original) ||
    price.original <= 0 ||
    price.original <= price.selling
  ) {
    return null
  }
  return Math.round((1 - price.selling / price.original) * 100)
}

/** Build a price object; empty/cleared original is omitted (not 0). */
export function buildVariantPrice(
  selling: number,
  original?: number | null,
): ProductPrice {
  const next: ProductPrice = {
    selling: Number.isFinite(selling) ? Math.max(0, selling) : 0,
    currency: 'INR',
  }
  if (
    original != null &&
    Number.isFinite(original) &&
    original > 0
  ) {
    next.original = original
  }
  return next
}

export function isOriginalPriceValid(price: ProductPrice): boolean {
  if (price.original == null) return true
  return (
    Number.isFinite(price.original) &&
    price.original >= 0 &&
    price.original >= price.selling
  )
}

export type ProductType = 'simple' | 'variable'

export type ProductOptionDef = {
  name: string
  values: string[]
}

export type VariantOptions = Record<string, string>

export type ProductVariant = {
  id: string
  sku: string
  options: VariantOptions
  /** Legacy fields kept in sync with options.Size / options.Colour */
  size: string
  color: string
  price: ProductPrice
  stock: number
  isActive: boolean
  image?: string
  discountPercent?: number
  /** Saved when marking out of stock so stock can be restored */
  previousStock?: number
}

export type ColorGallery = {
  color: string
  images: string[]
}

export type Product = {
  id: string
  slug: string
  name: string
  categoryId: string
  description: string
  /** Optional — API omits this field when null/empty */
  fabric?: string
  care: string[]
  images: string[]
  colorGalleries: ColorGallery[]
  productType: ProductType
  options: ProductOptionDef[]
  variants: ProductVariant[]
  isNew: boolean
  featured: boolean
  isActive: boolean
  tags: string[]
  createdAt: string
  updatedAt: string
  /** Derived fields returned by the API list/detail payloads */
  priceFrom?: ProductPrice
  sizes?: string[]
  colors?: string[]
  stock?: number
}

function normalizeVariant(raw: Partial<ProductVariant> & Record<string, unknown>): ProductVariant {
  const rawOptions =
    raw.options && typeof raw.options === 'object' && !Array.isArray(raw.options)
      ? (raw.options as VariantOptions)
      : {}
  const options: VariantOptions = {}
  for (const [key, value] of Object.entries(rawOptions)) {
    if (typeof value === 'string' && key.trim() && value.trim()) {
      options[key.trim()] = value.trim()
    }
  }
  const size =
    (typeof raw.size === 'string' && raw.size.trim()) ||
    options.Size ||
    options.size ||
    ''
  const color =
    (typeof raw.color === 'string' && raw.color.trim()) ||
    options.Colour ||
    options.Color ||
    options.color ||
    ''
  if (size && !options.Size && !options.size) options.Size = size
  if (color && !options.Colour && !options.Color && !options.color) {
    options.Colour = color
  }

  return {
    id: String(raw.id ?? ''),
    sku: String(raw.sku ?? ''),
    options,
    size,
    color,
    price: (() => {
      const selling = Number(raw.price?.selling ?? 0) || 0
      const originalRaw = (raw.price as { original?: unknown } | undefined)
        ?.original
      const original =
        originalRaw == null || originalRaw === ''
          ? undefined
          : Number(originalRaw)
      return buildVariantPrice(
        selling,
        original != null && Number.isFinite(original) && original > 0
          ? original
          : null,
      )
    })(),
    stock: Number(raw.stock ?? 0) || 0,
    isActive: raw.isActive !== false,
    ...(typeof raw.image === 'string' && raw.image ? { image: raw.image } : {}),
    ...(typeof raw.discountPercent === 'number'
      ? { discountPercent: raw.discountPercent }
      : {}),
    ...(typeof raw.previousStock === 'number'
      ? { previousStock: raw.previousStock }
      : {}),
  }
}

/** Normalize API payloads so optional/omitted fields are safe for the editor. */
export function normalizeProduct(raw: Product): Product {
  const variants = (raw.variants ?? []).map((v) =>
    normalizeVariant(v as ProductVariant & Record<string, unknown>),
  )
  const options =
    Array.isArray(raw.options) && raw.options.length > 0
      ? raw.options.map((o) => ({
          name: o.name,
          values: [...(o.values ?? [])],
        }))
      : deriveOptionsFromVariants(variants)
  const productType: ProductType =
    raw.productType === 'simple' || raw.productType === 'variable'
      ? raw.productType
      : options.length === 0
        ? 'simple'
        : 'variable'

  return {
    ...raw,
    fabric: raw.fabric ?? '',
    care: raw.care ?? [],
    images: raw.images ?? [],
    colorGalleries: raw.colorGalleries ?? [],
    productType,
    options: productType === 'simple' ? [] : options,
    variants,
    tags: raw.tags ?? [],
    description: raw.description ?? '',
  }
}

export function deriveOptionsFromVariants(variants: ProductVariant[]): ProductOptionDef[] {
  const order: string[] = []
  const valuesByName = new Map<string, string[]>()
  for (const variant of variants) {
    for (const [name, value] of Object.entries(variant.options ?? {})) {
      if (!valuesByName.has(name)) {
        valuesByName.set(name, [])
        order.push(name)
      }
      const list = valuesByName.get(name)!
      if (value && !list.includes(value)) list.push(value)
    }
  }
  return order.map((name) => ({ name, values: valuesByName.get(name) ?? [] }))
}

export function syncLegacyOptionFields(variant: ProductVariant): ProductVariant {
  return {
    ...variant,
    size: variant.options.Size || variant.options.size || '',
    color:
      variant.options.Colour ||
      variant.options.Color ||
      variant.options.color ||
      '',
  }
}

export function buildProductId(slug: string, skuPrefix: string): string {
  const prefix = skuPrefix.trim().replace(/-+$/g, '')
  return prefix ? `${prefix}-${slug}` : slug
}

export function buildVariantSku(
  productId: string,
  options: VariantOptions,
  fallback = 'default',
): string {
  const base = productId.trim() || 'product'
  const parts = Object.keys(options)
    .sort((a, b) => a.localeCompare(b))
    .map((key) => options[key]!.replace(/\s+/g, '').slice(0, 3).toUpperCase())
  return `${base}-${parts.length ? parts.join('-') : fallback.toUpperCase()}`
}

export function optionFingerprint(options: VariantOptions): string {
  return Object.keys(options)
    .sort((a, b) => a.localeCompare(b))
    .map((key) => `${key}=${options[key]}`)
    .join('|')
}

export function cartesianOptions(defs: ProductOptionDef[]): VariantOptions[] {
  if (defs.length === 0) return [{}]
  return defs.reduce<VariantOptions[]>(
    (acc, def) => {
      const next: VariantOptions[] = []
      for (const current of acc) {
        for (const value of def.values) {
          next.push({ ...current, [def.name]: value })
        }
      }
      return next
    },
    [{}],
  )
}

export type ProductListStatus = 'Active' | 'Low stock' | 'Out of stock' | 'Inactive'

const legacySampleProducts = [
  {
    id: 'bp-001',
    slug: 'rose-kanjeevaram-pattu-pavadai',
    name: 'Rose Kanjeevaram Pattu Pavadai',
    categoryId: 'pattu-pavada-sets',
    description:
      'A soft rose Kanjeevaram pavadai with delicate border work — made for festivals and first blessings.',
    fabric: 'Semi Kanjeevaram silk',
    care: ['Dry clean recommended.', 'Store folded with tissue.'],
    images: ['/pattu.png', '/pattupavvadi.jpg', '/hero1.png'],
    colorGalleries: [
      { color: 'Rose', images: ['/pattu.png', '/pattupavvadi.jpg'] },
      { color: 'Gold', images: ['/hero1.png'] },
    ],
    variants: [
      {
        id: 'bp-001-ROS-1Y',
        sku: 'bp-001-ROS-1Y',
        size: '1Y',
        color: 'Rose',
        price: { selling: 2499, original: 2999, currency: 'INR' },
        stock: 4,
        isActive: true,
      },
      {
        id: 'bp-001-ROS-2Y',
        sku: 'bp-001-ROS-2Y',
        size: '2Y',
        color: 'Rose',
        price: { selling: 2699, original: 3199, currency: 'INR' },
        stock: 3,
        isActive: true,
      },
      {
        id: 'bp-001-ROS-3Y',
        sku: 'bp-001-ROS-3Y',
        size: '3Y',
        color: 'Rose',
        price: { selling: 2899, original: 3399, currency: 'INR' },
        stock: 2,
        isActive: true,
      },
      {
        id: 'bp-001-ROS-4Y',
        sku: 'bp-001-ROS-4Y',
        size: '4Y',
        color: 'Rose',
        price: { selling: 3099, original: 3599, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
      {
        id: 'bp-001-GOL-2Y',
        sku: 'bp-001-GOL-2Y',
        size: '2Y',
        color: 'Gold',
        price: { selling: 2999, original: 3499, currency: 'INR' },
        stock: 2,
        isActive: true,
      },
      {
        id: 'bp-001-GOL-3Y',
        sku: 'bp-001-GOL-3Y',
        size: '3Y',
        color: 'Gold',
        price: { selling: 3199, original: 3699, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
      {
        id: 'bp-001-GOL-4Y',
        sku: 'bp-001-GOL-4Y',
        size: '4Y',
        color: 'Gold',
        price: { selling: 3399, original: 3899, currency: 'INR' },
        stock: 0,
        isActive: true,
      },
    ],
    isNew: false,
    featured: true,
    isActive: true,
    tags: ['ready-to-dispatch', 'bestseller'],
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
  {
    id: 'bp-002',
    slug: 'ivory-gold-aari-gown',
    name: 'Ivory & Gold Aari Gown',
    categoryId: 'aari-work-frocks',
    description: 'Ivory gown with gold aari work for celebrations.',
    fabric: 'Silk blend',
    care: ['Dry clean only.'],
    images: ['/aari-gown.png'],
    colorGalleries: [{ color: 'Ivory', images: ['/aari-gown.png'] }],
    variants: [
      {
        id: 'bp-002-IVO-2Y',
        sku: 'bp-002-IVO-2Y',
        size: '2Y',
        color: 'Ivory',
        price: { selling: 2899, original: 3299, currency: 'INR' },
        stock: 4,
        isActive: true,
      },
      {
        id: 'bp-002-IVO-3Y',
        sku: 'bp-002-IVO-3Y',
        size: '3Y',
        color: 'Ivory',
        price: { selling: 2999, original: 3399, currency: 'INR' },
        stock: 4,
        isActive: true,
      },
    ],
    isNew: true,
    featured: true,
    isActive: true,
    tags: ['new'],
    createdAt: '2026-08-05T00:00:00.000Z',
    updatedAt: '2026-08-05T00:00:00.000Z',
  },
  {
    id: 'bp-003',
    slug: 'peach-blossom-frock',
    name: 'Peach Blossom Frock',
    categoryId: 'ethnic-silk-frocks',
    description: 'Soft peach frock for everyday festive wear.',
    fabric: 'Silk cotton',
    care: ['Gentle wash.'],
    images: ['/peach-frock.png'],
    colorGalleries: [{ color: 'Peach', images: ['/peach-frock.png'] }],
    variants: [
      {
        id: 'bp-003-PEA-2Y',
        sku: 'bp-003-PEA-2Y',
        size: '2Y',
        color: 'Peach',
        price: { selling: 1499, original: 1799, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
      {
        id: 'bp-003-PEA-3Y',
        sku: 'bp-003-PEA-3Y',
        size: '3Y',
        color: 'Peach',
        price: { selling: 1499, original: 1799, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
    ],
    isNew: false,
    featured: false,
    isActive: true,
    tags: [],
    createdAt: '2026-07-20T00:00:00.000Z',
    updatedAt: '2026-07-20T00:00:00.000Z',
  },
  {
    id: 'bp-004',
    slug: 'royal-blue-pattu-gown',
    name: 'Royal Blue Pattu Gown',
    categoryId: 'ethnic-silk-frocks',
    description: 'Royal blue pattu gown with contrast border.',
    fabric: 'Pattu silk',
    care: ['Dry clean recommended.'],
    images: ['/blue-gown.png'],
    colorGalleries: [{ color: 'Royal', images: ['/blue-gown.png'] }],
    variants: [
      {
        id: 'bp-004-ROY-4Y',
        sku: 'bp-004-ROY-4Y',
        size: '4Y',
        color: 'Royal',
        price: { selling: 2599, original: 2999, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
    ],
    isNew: false,
    featured: true,
    isActive: true,
    tags: ['festive'],
    createdAt: '2026-07-12T00:00:00.000Z',
    updatedAt: '2026-07-12T00:00:00.000Z',
  },
  {
    id: 'bp-005',
    slug: 'lavender-aari-work-set',
    name: 'Lavender Aari Work Set',
    categoryId: 'aari-work-pavada',
    description: 'Lavender pavada set with fine aari work.',
    fabric: 'Georgette',
    care: ['Dry clean only.'],
    images: ['/lavender-set.png'],
    colorGalleries: [{ color: 'Lavender', images: ['/lavender-set.png'] }],
    variants: [
      {
        id: 'bp-005-LAV-5Y',
        sku: 'bp-005-LAV-5Y',
        size: '5Y',
        color: 'Lavender',
        price: { selling: 2399, original: 2799, currency: 'INR' },
        stock: 5,
        isActive: true,
      },
      {
        id: 'bp-005-LAV-4Y',
        sku: 'bp-005-LAV-4Y',
        size: '4Y',
        color: 'Lavender',
        price: { selling: 2299, original: 2699, currency: 'INR' },
        stock: 5,
        isActive: true,
      },
    ],
    isNew: false,
    featured: true,
    isActive: true,
    tags: ['bestseller'],
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
  },
  {
    id: 'bp-006',
    slug: 'sunshine-orange-pavadai',
    name: 'Sunshine Orange Pavadai',
    categoryId: 'budget-friendly',
    description: 'Bright orange pavadai for everyday celebrations.',
    fabric: 'Cotton silk',
    care: ['Gentle wash.'],
    images: ['/orange-pavadai.png'],
    colorGalleries: [{ color: 'Orange', images: ['/orange-pavadai.png'] }],
    variants: [
      {
        id: 'bp-006-SUN-3Y',
        sku: 'bp-006-SUN-3Y',
        size: '3Y',
        color: 'Orange',
        price: { selling: 1299, original: 1499, currency: 'INR' },
        stock: 2,
        isActive: true,
      },
      {
        id: 'bp-006-SUN-4Y',
        sku: 'bp-006-SUN-4Y',
        size: '4Y',
        color: 'Orange',
        price: { selling: 1299, original: 1499, currency: 'INR' },
        stock: 1,
        isActive: true,
      },
    ],
    isNew: false,
    featured: false,
    isActive: true,
    tags: ['budget'],
    createdAt: '2026-06-18T00:00:00.000Z',
    updatedAt: '2026-06-18T00:00:00.000Z',
  },
  {
    id: 'bp-007',
    slug: 'kota-cotton-summer-set',
    name: 'Kota Cotton Summer Set',
    categoryId: 'kota-collection',
    description: 'Breathable kota cotton set for summer days.',
    fabric: 'Kota cotton',
    care: ['Machine wash cold.'],
    images: ['/kota-set.png'],
    colorGalleries: [
      { color: 'Blue', images: ['/kota-set.png'] },
      { color: 'Mint', images: ['/kota-mint.png'] },
    ],
    variants: [
      {
        id: 'bp-007-BLU-3Y',
        sku: 'bp-007-BLU-3Y',
        size: '3Y',
        color: 'Blue',
        price: { selling: 1699, original: 1999, currency: 'INR' },
        stock: 3,
        isActive: true,
      },
      {
        id: 'bp-007-BLU-4Y',
        sku: 'bp-007-BLU-4Y',
        size: '4Y',
        color: 'Blue',
        price: { selling: 1699, original: 1999, currency: 'INR' },
        stock: 3,
        isActive: true,
      },
    ],
    isNew: true,
    featured: true,
    isActive: true,
    tags: ['summer', 'new'],
    createdAt: '2026-08-10T00:00:00.000Z',
    updatedAt: '2026-08-10T00:00:00.000Z',
  },
]

export const products: Product[] = legacySampleProducts.map((p) =>
  normalizeProduct(p as Product),
)

export function getProductById(id: string): Product | undefined {
  return products.find((p) => p.id === id)
}

export function getProductTotalStock(product: Product): number {
  // Prefer live variant totals so Visibility “Out of stock” updates the sidebar immediately
  if (product.variants?.length) {
    return product.variants.reduce((sum, v) => sum + v.stock, 0)
  }
  if (typeof product.stock === 'number') return product.stock
  return 0
}

export function getProductListPrice(product: Product): number {
  if (product.priceFrom?.selling != null) return product.priceFrom.selling
  if (product.variants.length === 0) return 0
  return Math.min(...product.variants.map((v) => v.price.selling))
}

export function getProductListStatus(product: Product): ProductListStatus {
  if (!product.isActive) return 'Inactive'
  const stock = getProductTotalStock(product)
  if (stock <= 0) return 'Out of stock'
  if (stock <= 3) return 'Low stock'
  return 'Active'
}

export function isProductOutOfStock(product: Product): boolean {
  const variants = product.variants ?? []
  return variants.length > 0 && variants.every((v) => v.stock <= 0)
}

/** Soft out-of-stock: stock → 0, previousStock remembered for restore. */
export function markProductOutOfStock(variants: ProductVariant[]): ProductVariant[] {
  return variants.map((v) => ({
    ...v,
    previousStock: v.stock > 0 ? v.stock : (v.previousStock ?? 0),
    stock: 0,
  }))
}

/** Restore stock from previousStock (defaults to 1 if none saved). */
export function markProductInStock(variants: ProductVariant[]): ProductVariant[] {
  return variants.map((v) => {
    const restored = v.previousStock != null && v.previousStock > 0 ? v.previousStock : 1
    const { previousStock: _, ...rest } = v
    return { ...rest, stock: restored }
  })
}

export function getProductColorCount(product: Product): number {
  const colourOption = product.options.find(
    (o) => o.name.toLowerCase() === 'colour' || o.name.toLowerCase() === 'color',
  )
  if (colourOption) return colourOption.values.length
  return new Set(product.variants.map((v) => v.color).filter(Boolean)).size
}

export function getProductSizeCount(product: Product): number {
  const sizeOption = product.options.find((o) => o.name.toLowerCase() === 'size')
  if (sizeOption) return sizeOption.values.length
  return new Set(product.variants.map((v) => v.size).filter(Boolean)).size
}

export function getProductOptionSummary(product: Product): string {
  if (product.productType === 'simple') return 'Simple product'
  if (product.options.length === 0) {
    return `${product.variants.length} variant${product.variants.length === 1 ? '' : 's'}`
  }
  return product.options.map((o) => `${o.name} (${o.values.length})`).join(' · ')
}

export function getCategoryName(categoryId: string, cats: Category[] = categories): string {
  return cats.find((c) => c.id === categoryId)?.name ?? categoryId
}

export function emptyProduct(): Product {
  const now = new Date().toISOString()
  return {
    id: '',
    slug: '',
    name: '',
    categoryId: categories[0]?.id ?? '',
    description: '',
    fabric: '',
    care: [''],
    images: [],
    colorGalleries: [],
    productType: 'simple',
    options: [],
    variants: [
      {
        id: '',
        sku: '',
        options: {},
        size: '',
        color: '',
        price: buildVariantPrice(0),
        stock: 0,
        isActive: true,
      },
    ],
    isNew: true,
    featured: false,
    isActive: true,
    tags: [],
    createdAt: now,
    updatedAt: now,
  }
}
