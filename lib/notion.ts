import { Client } from '@notionhq/client'
import { cache } from 'react'

const notion = new Client({ auth: process.env.NOTION_TOKEN })

// ── Types ──────────────────────────────────────────────────────────────────

export type Member = {
  id: string
  name: string
  course: string
  period: string
  email: string
  order: number
  active: boolean
  imageUrl: string | null
}

export type Publication = {
  id: string
  title: string
  authors: string
  journal: string
  date: string
  url: string
  citations: number
}

export type Project = {
  id: string
  title: string
  description: string
  period: string
  status: string
  tags: string[]
  thumbnailUrl: string | null
}

export type NewsItem = {
  id: string
  title: string
  date: string
  category: string
  content: string
  link: string
  imageUrl: string | null
  imageUrls: string[]
}

// ── Helpers ────────────────────────────────────────────────────────────────

// Notion splits text into multiple segments whenever formatting changes
// (bold, links, colors…), so every segment must be joined to get the full text.
function joinPlainText(segments: any): string {
  if (!Array.isArray(segments)) return ''
  return segments.map((t: any) => t?.plain_text ?? '').join('')
}
function getTitle(prop: any): string {
  return joinPlainText(prop?.title)
}
function getRichText(prop: any): string {
  return joinPlainText(prop?.rich_text)
}
function getSelect(prop: any): string {
  return prop?.select?.name ?? ''
}
function getSelectOrRichText(prop: any): string {
  return prop?.select?.name ?? joinPlainText(prop?.rich_text)
}
function getMultiSelect(prop: any): string[] {
  return prop?.multi_select?.map((s: any) => s.name) ?? []
}
function getNumber(prop: any): number {
  return prop?.number ?? 0
}
function getUrl(prop: any): string {
  return prop?.url ?? ''
}
function getEmail(prop: any): string {
  return prop?.email ?? ''
}
function getCheckbox(prop: any): boolean {
  return prop?.checkbox ?? false
}
function getDate(prop: any): string {
  return prop?.date?.start ?? ''
}
function getRawFileUrls(prop: any): string[] {
  const files = prop?.files
  if (!files || files.length === 0) return []

  return files
    .map((f: any) => (f.type === 'external' ? f.external.url : f.file?.url ?? null))
    .filter((url: string | null): url is string => Boolean(url))
}

// ── Images ─────────────────────────────────────────────────────────────────
// Files uploaded to Notion come back as signed S3 links that expire after about an
// hour and change on every query, so neither browsers nor the server can cache them.
// Pages therefore get a stable proxy path (`/api/notion-image?...`) instead; the
// proxy looks up a fresh signed link only when it actually has to fetch the file.
// `v` changes when the Notion row is edited, so a replaced image gets a new URL.

const IMAGE_SOURCES = {
  members: { env: 'NOTION_MEMBERS_DB_ID', props: ['image'] },
  projects: { env: 'NOTION_PROJECTS_DB_ID', props: ['thumbnail'] },
  news: { env: 'NOTION_NEWS_DB_ID', props: ['image'] },
} as const

export type NotionImageDb = keyof typeof IMAGE_SOURCES

export function isNotionImageSource(db: string, prop: string): db is NotionImageDb {
  return Object.prototype.hasOwnProperty.call(IMAGE_SOURCES, db) &&
    (IMAGE_SOURCES[db as NotionImageDb].props as readonly string[]).includes(prop)
}

function getImagePaths(db: NotionImageDb, page: any, prop: string): string[] {
  const version = Date.parse(page.last_edited_time ?? '').toString(36)
  return getRawFileUrls(page.properties[prop]).map((_, index) => {
    const params = new URLSearchParams({ db, page: page.id, prop, i: String(index), v: version })
    return `/api/notion-image?${params.toString()}`
  })
}

function getImagePath(db: NotionImageDb, page: any, prop: string): string | null {
  return getImagePaths(db, page, prop)[0] ?? null
}

const normalizeId = (id: string) => id.replace(/-/g, '').toLowerCase()

// One database query serves every image in it. Kept in memory (not `unstable_cache`:
// the proxy calls this from inside its own cached function, where a nested cache is
// not applied) and well under the ~1 hour lifetime of the signed links; an expired
// link is still handled by `fresh` below. Concurrent lookups share one query.
const SIGNED_URL_TTL_MS = 30 * 60 * 1000
const signedUrlCache = new Map<NotionImageDb, { at: number; urls: Promise<Record<string, Record<string, string[]>>> }>()

function getSignedImageUrls(db: NotionImageDb): Promise<Record<string, Record<string, string[]>>> {
  const hit = signedUrlCache.get(db)
  if (hit && Date.now() - hit.at < SIGNED_URL_TTL_MS) return hit.urls

  const { env, props } = IMAGE_SOURCES[db]
  const urls = queryAll(process.env[env]!, []).then(rows =>
    Object.fromEntries(
      rows.map((p: any) => [p.id, Object.fromEntries(props.map(prop => [prop, getRawFileUrls(p.properties[prop])]))]),
    ),
  )
  signedUrlCache.set(db, { at: Date.now(), urls })
  urls.catch(() => signedUrlCache.delete(db))
  return urls
}

/** The current downloadable URL of an image referenced by a proxy path, or null if it no longer exists. */
export async function resolveNotionImageUrl(
  db: NotionImageDb,
  pageId: string,
  prop: string,
  index: number,
  { fresh = false } = {},
): Promise<string | null> {
  if (!fresh) {
    const urls = await getSignedImageUrls(db)
    const url = urls[pageId]?.[prop]?.[index]
    if (url) return url
  }

  // Not in the cached listing (new row, or its link expired): ask Notion for this page
  // directly, but only serve it if it really belongs to the expected database.
  const page: any = await notion.pages.retrieve({ page_id: pageId }).catch(() => null)
  const parentId = page?.parent?.database_id
  if (!parentId || normalizeId(parentId) !== normalizeId(process.env[IMAGE_SOURCES[db].env] ?? '')) return null
  return getRawFileUrls(page.properties?.[prop])[index] ?? null
}

// ── Fetchers ───────────────────────────────────────────────────────────────

// Notion returns at most 100 rows per query, so follow the cursor until every
// row has been read; otherwise rows past the first 100 silently disappear.
async function queryAll(databaseId: string, sorts: any[]): Promise<any[]> {
  const results: any[] = []
  let cursor: string | undefined = undefined

  do {
    const res: any = await notion.databases.query({
      database_id: databaseId,
      sorts,
      start_cursor: cursor,
      page_size: 100,
    })
    results.push(...res.results)
    cursor = res.has_more ? res.next_cursor ?? undefined : undefined
  } while (cursor)

  return results.filter((p: any) => p.object === 'page')
}

// `cache` dedupes calls within one render, e.g. generateMetadata + page.
export const getMembers = cache(async (): Promise<Member[]> => {
  const results = await queryAll(process.env.NOTION_MEMBERS_DB_ID!, [{ property: 'order', direction: 'ascending' }])

  return results.map((p: any) => ({
    id: p.id,
    name: getTitle(p.properties.name),
    course: getSelect(p.properties.course),
    period: getRichText(p.properties.period),
    email: getEmail(p.properties.email),
    order: getNumber(p.properties.order),
    active: getCheckbox(p.properties.active),
    imageUrl: getImagePath('members', p, 'image'),
  }))
})

export const getPublications = cache(async (): Promise<Publication[]> => {
  const results = await queryAll(process.env.NOTION_PUBLICATIONS_DB_ID!, [{ property: 'date', direction: 'descending' }])

  return results.map((p: any) => ({
    id: p.id,
    title: getTitle(p.properties.title),
    authors: getRichText(p.properties.authors),
    journal: getSelectOrRichText(p.properties.journal),
    date: getDate(p.properties.date),
    url: getUrl(p.properties.url),
    citations: getNumber(p.properties.citations),
  }))
})

export const getProjects = cache(async (): Promise<Project[]> => {
  const results = await queryAll(process.env.NOTION_PROJECTS_DB_ID!, [{ property: 'title', direction: 'ascending' }])

  return results.map((p: any) => ({
    id: p.id,
    title: getTitle(p.properties.title),
    description: getRichText(p.properties.description),
    period: getRichText(p.properties.period),
    status: getSelect(p.properties.status),
    tags: getMultiSelect(p.properties.tags),
    thumbnailUrl: getImagePath('projects', p, 'thumbnail'),
  }))
})

export const getNews = cache(async (): Promise<NewsItem[]> => {
  const results = await queryAll(process.env.NOTION_NEWS_DB_ID!, [{ property: 'date', direction: 'descending' }])

  return results.map((p: any) => ({
    id: p.id,
    title: getTitle(p.properties.title),
    date: getDate(p.properties.date),
    category: getSelect(p.properties.category),
    content: getRichText(p.properties.content),
    link: getUrl(p.properties.link),
    imageUrl: getImagePath('news', p, 'image'),
    imageUrls: getImagePaths('news', p, 'image'),
  }))
})
