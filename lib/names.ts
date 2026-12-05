/**
 * Member names are stored in Notion as "한글 / English" (e.g. "서준오 / JoonOh Seo").
 * Split them so the Korean name can be shown first and the English name on its own,
 * smaller line. Names without a slash are returned as-is.
 */
export function splitName(name: string): { primary: string; secondary: string | null } {
  const i = name.indexOf('/')
  if (i === -1) return { primary: name.trim(), secondary: null }
  const primary = name.slice(0, i).trim()
  const secondary = name.slice(i + 1).trim()
  if (!primary) return { primary: secondary, secondary: null }
  return { primary, secondary: secondary || null }
}
