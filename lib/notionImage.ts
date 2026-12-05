export type NotionImageFit = 'cover' | 'contain' | 'inside'

/**
 * Adds a target size to an image path from lib/notion (`/api/notion-image?db=...`).
 * `inside` keeps the original aspect ratio and only shrinks to fit `width` (and `height`, if non-zero).
 */
export function buildNotionImageProxyUrl(
  path: string,
  width = 480,
  height = 480,
  fit: NotionImageFit = 'cover',
): string {
  const [base, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  params.set('w', String(width))
  params.set('h', String(height))
  params.set('fit', fit)

  return `${base}?${params.toString()}`
}
