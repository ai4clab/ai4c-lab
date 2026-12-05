import sharp from 'sharp'
import { unstable_cache } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import { isNotionImageSource, resolveNotionImageUrl, type NotionImageDb } from '@/lib/notion'
import type { NotionImageFit } from '@/lib/notionImage'

export const runtime = 'nodejs'

class ImageNotFound extends Error {}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function intParam(value: string | null, fallback: number): number {
  const n = Number(value ?? fallback)
  return Number.isFinite(n) ? Math.round(n) : fallback
}

async function download(url: string): Promise<Response> {
  if (new URL(url).protocol !== 'https:') throw new ImageNotFound()
  // The signed URL differs on every lookup, so caching the raw download is pointless;
  // the resized result is cached below instead.
  return fetch(url, { cache: 'no-store' })
}

// Resized images are cached on the server, keyed by every argument. `version` is part
// of the key only so that editing the Notion row produces a new entry.
const renderImage = unstable_cache(
  async (
    db: NotionImageDb,
    page: string,
    prop: string,
    index: number,
    version: string,
    width: number,
    height: number,
    fit: NotionImageFit,
  ): Promise<string> => {
    void version
    let url = await resolveNotionImageUrl(db, page, prop, index)
    if (!url) throw new ImageNotFound()

    let upstream = await download(url)
    if (!upstream.ok) {
      // Most likely an expired signed link from the cached listing: look it up again.
      url = await resolveNotionImageUrl(db, page, prop, index, { fresh: true })
      if (!url) throw new ImageNotFound()
      upstream = await download(url)
      if (!upstream.ok) throw new Error(`Upstream image request failed: ${upstream.status}`)
    }

    const pipeline = sharp(Buffer.from(await upstream.arrayBuffer())).rotate()
    if (fit === 'inside') {
      pipeline.resize({ width, height: height || undefined, fit: 'inside', withoutEnlargement: true })
    } else {
      pipeline.resize(width, height || width, {
        fit,
        position: 'centre',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
    }
    const output = await pipeline.webp({ quality: 80 }).toBuffer()
    return output.toString('base64')
  },
  ['notion-image-v2'],
  { revalidate: 60 * 60 * 24 * 7 },
)

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const db = q.get('db') ?? ''
  const page = q.get('page') ?? ''
  const prop = q.get('prop') ?? ''
  const version = q.get('v') ?? ''

  if (!isNotionImageSource(db, prop) || !/^[0-9a-f-]{32,36}$/i.test(page) || !/^[0-9a-z]{0,16}$/.test(version)) {
    return NextResponse.json({ error: 'Invalid image reference' }, { status: 400 })
  }

  const index = clamp(intParam(q.get('i'), 0), 0, 49)
  const width = clamp(intParam(q.get('w'), 480), 64, 2000)
  const heightParam = intParam(q.get('h'), 480)
  const height = heightParam <= 0 ? 0 : clamp(heightParam, 64, 2000)
  const fitParam = q.get('fit')
  const fit: NotionImageFit = fitParam === 'contain' || fitParam === 'inside' ? fitParam : 'cover'

  try {
    const base64 = await renderImage(db, page, prop, index, version, width, height, fit)
    return new NextResponse(Buffer.from(base64, 'base64') as unknown as BodyInit, {
      headers: {
        'Content-Type': 'image/webp',
        // The URL carries the row's version, so a cached copy never goes stale.
        'Cache-Control': version
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000',
      },
    })
  } catch (err) {
    if (err instanceof ImageNotFound) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 })
    }
    console.error('notion-image:', err)
    return NextResponse.json({ error: 'Failed to load image' }, { status: 502 })
  }
}
