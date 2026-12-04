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
function getFileUrl(prop: any): string | null {
  const files = prop?.files
  if (!files || files.length === 0) return null
  const f = files[0]
  return f.type === 'external' ? f.external.url : f.file?.url ?? null
}

function getFileUrls(prop: any): string[] {
  const files = prop?.files
  if (!files || files.length === 0) return []

  return files
    .map((f: any) => (f.type === 'external' ? f.external.url : f.file?.url ?? null))
    .filter((url: string | null): url is string => Boolean(url))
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
    imageUrl: getFileUrl(p.properties.image),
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
    thumbnailUrl: getFileUrl(p.properties.thumbnail),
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
    imageUrl: getFileUrl(p.properties.image),
    imageUrls: getFileUrls(p.properties.image),
  }))
})
