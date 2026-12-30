import Landing from './_ui/Landing'

export default function Page({ searchParams }: { searchParams: { room?: string | string[] } }) {
  const room = typeof searchParams.room === 'string' ? searchParams.room.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase() : ''
  return <Landing room={room} />
}
