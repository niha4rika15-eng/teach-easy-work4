export type StockImage = {
  url: string
  width: number
  height: number
  mime: 'image/jpeg' | 'image/png'
  title: string
  author: string
  license: string
  sourceUrl: string
}

type CommonsResponse = {
  query?: {
    pages?: Record<string, {
      title?: string
      index?: number
      imageinfo?: Array<{
        thumburl?: string
        thumbwidth?: number
        thumbheight?: number
        mime?: string
        descriptionurl?: string
        extmetadata?: Record<string, { value?: string }>
      }>
    }>
  }
}

// Wikimedia asks API clients for a descriptive User-Agent with contact details.
const USER_AGENT = 'TeachEasy/1.0 (https://teach-easy.vercel.app; educational slide generator) Node.js'
const cache = new Map<string, StockImage | null>()
let throttledUntil = 0
const stripHtml = (value = '') => value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
const NON_LETTER_OR_NUMBER = new RegExp('[^\\p{L}\\p{N}\\s-]', 'gu')

const STOP_WORDS = new Set(['and', 'of', 'the', 'a', 'an', 'with', 'for', 'in', 'on', 'to', 'diagram', 'labeled', 'illustration', 'icon', 'icons', 'structure'])

// Long, specific hooks rarely match; retry with progressively shorter keyword sets.
export function imageQueryVariants(query: string) {
  const words = query.toLowerCase().replace(NON_LETTER_OR_NUMBER, ' ').split(/\s+/).filter((word) => word && !STOP_WORDS.has(word))
  return Array.from(new Set([query.trim(), words.slice(0, 4).join(' '), words.slice(0, 2).join(' '), words[0] ?? ''].filter((value) => value.length >= 2)))
}

// Openly licensed photos and illustrations from Wikimedia Commons (no API key required).
export async function searchStockImage(query: string): Promise<StockImage | null> {
  const key = query.trim().toLowerCase()
  if (cache.has(key)) return cache.get(key) ?? null
  const keywords = imageQueryVariants(query)[1]?.split(' ').filter((word) => word.length >= 3) ?? []
  for (const variant of imageQueryVariants(query).slice(0, 3)) {
    if (Date.now() < throttledUntil) return null
    const found = await searchCommons(variant, keywords)
    if (found) {
      cache.set(key, found)
      return found
    }
  }
  cache.set(key, null)
  return null
}

// Runs searches a few at a time so a long deck does not trip Wikimedia's rate limit.
export async function searchStockImages(queries: string[], concurrency = 3) {
  const results = new Map<string, StockImage>()
  for (let offset = 0; offset < queries.length; offset += concurrency) {
    await Promise.all(queries.slice(offset, offset + concurrency).map(async (query) => {
      const found = await searchStockImage(query)
      if (found) results.set(query, found)
    }))
  }
  return results
}

// A result is relevant only if its file name or description mentions one of the query's keywords.
function isRelevant(text: string, keywords: string[]) {
  const haystack = text.toLowerCase()
  return !keywords.length || keywords.some((word) => haystack.includes(word.replace(/s$/, '')))
}

async function searchCommons(query: string, keywords: string[]): Promise<StockImage | null> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query.slice(0, 120)} filetype:bitmap`,
    gsrlimit: '5',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '1024',
    origin: '*',
  })
  try {
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 86_400 },
    })
    if (response.status === 429) {
      throttledUntil = Date.now() + 60_000
      return null
    }
    if (!response.ok) return null
    const payload = await response.json() as CommonsResponse
    const pages = Object.values(payload.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    for (const page of pages) {
      const info = page.imageinfo?.[0]
      if (!info?.thumburl || !info.thumbwidth || !info.thumbheight) continue
      if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') continue
      const metadata = info.extmetadata ?? {}
      if (!isRelevant(`${page.title ?? ''} ${stripHtml(metadata.ImageDescription?.value)} ${stripHtml(metadata.ObjectName?.value)}`, keywords)) continue
      return {
        url: info.thumburl,
        width: info.thumbwidth,
        height: info.thumbheight,
        mime: info.mime,
        title: (page.title ?? query).replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
        author: stripHtml(metadata.Artist?.value) || 'Wikimedia Commons contributor',
        license: stripHtml(metadata.LicenseShortName?.value) || 'See source',
        sourceUrl: info.descriptionurl ?? 'https://commons.wikimedia.org',
      }
    }
    return null
  } catch {
    return null
  }
}

export async function downloadStockImage(image: StockImage): Promise<Buffer | null> {
  try {
    const response = await fetch(image.url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) })
    if (!response.ok) return null
    const bytes = Buffer.from(await response.arrayBuffer())
    return bytes.length > 0 && bytes.length <= 4 * 1024 * 1024 ? bytes : null
  } catch {
    return null
  }
}
