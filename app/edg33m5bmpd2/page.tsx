import Landing from './_ui/Landing'

/** `?join`, used by the QR code and the invite link, goes straight to the name. */
export default function Page({ searchParams }: { searchParams: { join?: string | string[] } }) {
  return <Landing joining={searchParams.join !== undefined} />
}
