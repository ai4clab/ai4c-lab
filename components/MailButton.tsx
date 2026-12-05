type MailButtonProps = {
  email: string
  /** Whose address this is, for the accessible label (the address itself is not shown). */
  name: string
  className?: string
}

// Compact "메일" button used instead of printing long addresses that wrap badly.
export default function MailButton({ email, name, className = '' }: MailButtonProps) {
  return (
    <a
      href={`mailto:${email}`}
      title={email}
      aria-label={`${name}에게 메일 보내기 (${email})`}
      className={`inline-flex items-center gap-1.5 h-7 px-2.5 border border-border bg-paper font-sans text-xs text-muted transition-colors hover:border-accent hover:text-accent ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <path d="M4 7l8 6 8-6" />
      </svg>
      메일
    </a>
  )
}
