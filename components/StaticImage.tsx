'use client'

import Image, { type ImageProps } from 'next/image'

// For images in /public that are already WebP and come in two prebuilt sizes:
// `name.webp` (large) and `name-sm.webp` (800px wide). They are served as plain
// static files straight from the CDN instead of going through /_next/image, which
// re-encodes and caches every width/format combination separately; on a quiet site
// that cache is usually cold, so visitors waited for the conversion.
function prebuiltSizeLoader({ src, width }: { src: string; width: number }): string {
  return width <= 828 ? src.replace(/\.webp$/, '-sm.webp') : src
}

// The loader has to live in a client module: functions can't be passed from server components.
export default function StaticImage(props: ImageProps) {
  return <Image {...props} loader={prebuiltSizeLoader} />
}
