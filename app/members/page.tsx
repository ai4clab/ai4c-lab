import type { Metadata } from 'next'
import { getMembers, Member } from '@/lib/notion'
import { buildNotionImageProxyUrl } from '@/lib/notionImage'
import Image from 'next/image'
import Link from 'next/link'
import MailButton from '@/components/MailButton'
import { splitName } from '@/lib/names'

export const revalidate = 60

export const metadata: Metadata = { title: 'Members' }

const courseOrder: Record<string, number> = {
  Professor: 0, PhD: 1, Master: 2, Undergraduate: 3,
}
const courseLabel: Record<string, string> = {
  Professor: 'Faculty', PhD: 'Ph.D. Course', Master: 'M.Sc. Course', Undergraduate: 'Undergraduate Internship',
}

function normalizeCourse(course: string): string {
  const c = course.trim().toLowerCase()

  if (c === 'professor' || c === 'faculty') return 'Professor'
  if (c === 'phd' || c === 'ph.d.' || c === 'ph.d. course' || c === 'phd course') return 'PhD'
  if (c === 'master' || c === "master's" || c === 'm.sc.' || c === 'm.sc. course' || c === 'msc' || c === 'msc course') return 'Master'
  if (c === 'undergraduate' || c === 'undergraduate internship') return 'Undergraduate'

  return course || 'Other'
}

function groupByRole(members: Member[]) {
  return members.reduce<Record<string, Member[]>>((acc, m) => {
    const key = normalizeCourse(m.course)
    if (!acc[key]) acc[key] = []
    acc[key].push(m)
    return acc
  }, {})
}

function MemberCard({ m }: { m: Member }) {
  const isProfessor = normalizeCourse(m.course) === 'Professor'
  const { primary, secondary } = splitName(m.name)

  // Only the professor card links somewhere, so only it gets a hover affordance.
  // That link is stretched over the card (not wrapped around it) so the mail button
  // inside can be its own link instead of a nested <a>.
  return (
    <div className={`group relative min-w-0 h-full flex flex-col border border-surface bg-white p-4 md:p-6 ${
      isProfessor ? 'transition-all duration-300 hover:border-accent hover:-translate-y-1' : ''
    }`}>
      {isProfessor && (
        <Link href="/professor" aria-label={`${primary} 교수 소개 보기`} className="absolute inset-0 z-[1]" />
      )}
      <div
        className="relative aspect-square rounded-full overflow-hidden mb-4 mx-auto"
        style={{
          width: 'min(160px, calc(100% - 16px))',
          background: 'var(--surface)',
          border: '0.75px solid var(--border)',
        }}
      >
        {m.imageUrl ? (
          <Image
            src={buildNotionImageProxyUrl(m.imageUrl, 480, 480, 'cover')}
            alt={primary}
            fill
            sizes="(max-width: 768px) calc(50vw - 72px), 160px"
            unoptimized
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-pretendard font-bold text-2xl text-accent">
            {primary.charAt(0)}
          </div>
        )}
      </div>
      <div className="text-center flex flex-col flex-1">
        <h3 className="mb-2">
          <span className="block font-pretendard font-semibold tracking-[-0.01em] text-lg leading-snug text-ink text-balance">{primary}</span>
          {secondary && (
            <span lang="en" className="block mt-0.5 font-pretendard font-medium text-[13px] leading-snug text-muted text-balance">{secondary}</span>
          )}
        </h3>
        <p className="font-sans text-xs mb-1 text-highlight">
          {isProfessor ? 'Professor' : (courseLabel[normalizeCourse(m.course)] ?? m.course)}
        </p>
        {m.period && <p className="font-sans text-xs text-muted tabular-nums">{m.period}</p>}
        {m.email && (
          // mt-auto keeps the buttons on one line across cards of different heights.
          <div className="mt-auto pt-4">
            <MailButton email={m.email} name={primary} className="relative z-10" />
          </div>
        )}
      </div>
    </div>
  )
}

export default async function MembersPage() {
  const members = await getMembers()
  const active = members.filter(m => m.active)
  const alumni = members.filter(m => !m.active)
  const grouped = groupByRole(active)
  const sortedRoles = Object.keys(grouped).sort((a, b) => (courseOrder[a] ?? 99) - (courseOrder[b] ?? 99))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-20">
      {/* Header */}
      <div className="border-b border-border pb-8 mb-16">
        <p className="font-sans text-xs tracking-[0.15em] uppercase mb-4 fade-up text-highlight">People</p>
        <h1 className="font-display text-5xl md:text-6xl text-accent fade-up fade-up-delay-1">Lab Members</h1>
      </div>

      {/* Active members grouped by role */}
      {sortedRoles.map(role => (
        <div key={role} className="mb-16">
          <div className="flex items-center gap-4 mb-8">
            <h2 className="font-sans text-sm tracking-widest uppercase text-muted">
              {courseLabel[role] ?? role}
            </h2>
            <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
            <span className="font-sans text-xs px-3 py-1 bg-surface text-muted">
              {grouped[role].length}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {grouped[role].map(m => <MemberCard key={m.id} m={m} />)}
          </div>
        </div>
      ))}

      {/* Alumni */}
      {alumni.length > 0 && (
        <div className="mt-20 pt-12 border-t border-border">
          <div className="flex items-center gap-4 mb-8">
            <h2 className="font-sans text-sm tracking-widest uppercase text-muted">Alumni</h2>
            <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {alumni.map(m => (
              <div key={m.id} className="min-w-0 text-center p-4 border border-border bg-surface">
                <p className="font-pretendard font-semibold text-sm">{splitName(m.name).primary}</p>
                {splitName(m.name).secondary && (
                  <p lang="en" className="font-pretendard text-[11px] leading-snug text-muted text-balance">{splitName(m.name).secondary}</p>
                )}
                <p className="font-sans text-xs mt-1 text-muted">{m.period}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
