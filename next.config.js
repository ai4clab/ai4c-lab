/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'prod-files-secure.s3.us-west-2.amazonaws.com' },
      { protocol: 'https', hostname: 's3.us-west-2.amazonaws.com' },
      { protocol: 'https', hostname: '**.notion.so' },
    ],
  },
  // Vercel serves /public files with `max-age=0, must-revalidate`, so browsers re-check
  // every image on every visit. Let them reuse it for a day (and show the cached copy
  // while re-checking for a week). A replaced file with the same name can therefore
  // take up to a day to show for returning visitors; give it a new name to update at once.
  async headers() {
    return [
      {
        source: '/src/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ]
  },
}

module.exports = nextConfig
