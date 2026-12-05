// Shared by the server (to pick the first slide) and the client slideshow.
// Must not live in a 'use client' module: server components would get a client reference, not the values.
export const HERO_IMAGES = Array.from({ length: 12 }, (_, i) => `/src/landing-img/${i + 1}.webp`)
export const HERO_IMAGE_COUNT = HERO_IMAGES.length
