// A quiet empty state: a small horizon drawing and one friendly line.
export function EmptyState({ line, children }: { line: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <svg width="132" height="72" viewBox="0 0 132 72" fill="none" aria-hidden="true">
        <circle cx="84" cy="44" r="14" fill="var(--accent)" opacity="0.28" />
        <circle cx="84" cy="44" r="8" fill="var(--accent)" opacity="0.7" />
        <path d="M6 52c22-8 40-6 60-2s40 5 60-2" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M26 62h80" stroke="var(--line)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <p className="mt-5 max-w-xs text-[17px] text-muted">{line}</p>
      {children}
    </div>
  )
}
