import Landing from './_ui/Landing'

/** `?join`, used by the QR code and the invite link, goes straight to the name. */
export default async function Page({ searchParams }: { searchParams: Promise<{ join?: string | string[] }> }) {
  return <Landing joining={(await searchParams).join !== undefined} />
}
