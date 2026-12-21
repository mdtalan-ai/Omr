import { QUESTIONS } from '../../config/questions'
import { localDate, parseDay } from '../../lib/time'

/* Search, question and date filters for the Log. */
export type DateMode = 'all' | '7' | '30' | 'custom'
export interface FilterState {
  search: string
  questionIds: string[] // which questions to show; all of them by default
  dates: DateMode // 'all' by default
  from: string // custom range, YYYY-MM-DD or '' (open-ended)
  to: string
}
export const ALL_QUESTIONS = QUESTIONS.map((q) => q.id)
export const NO_FILTERS: FilterState = { search: '', questionIds: ALL_QUESTIONS, dates: 'all', from: '', to: '' }

export const someQuestionsOff = (f: FilterState) => QUESTIONS.some((q) => !f.questionIds.includes(q.id))
/** Is the date filter actually narrowing anything? (An empty custom range doesn't.) */
export const datesActive = (f: FilterState) => f.dates !== 'all' && !(f.dates === 'custom' && !f.from && !f.to)
export const hasFilters = (f: FilterState) => !!(f.search.trim() || someQuestionsOff(f) || datesActive(f))

/** The date range actually in use. '' means no limit on that side. */
export function rangeOf(f: FilterState, today: string): { from: string; to: string } {
  if (f.dates === 'all') return { from: '', to: '' }
  if (f.dates === 'custom') return { from: f.from, to: f.to }
  const d = parseDay(today)
  d.setDate(d.getDate() - (Number(f.dates) - 1))
  return { from: localDate(d), to: today }
}

const DATE_OPTIONS: { id: DateMode; label: string }[] = [
  { id: 'all', label: 'All dates' },
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
  { id: 'custom', label: 'Custom range' },
]

/*
  The date filter, always visible under the question toggles.
  "All dates" is on to start. "Custom range" shows From / To boxes;
  leave either one empty to keep that side open.
*/
export function DateFilter({ f, set }: { f: FilterState; set: (patch: Partial<FilterState>) => void }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Dates" className="flex flex-wrap gap-2">
        {DATE_OPTIONS.map((o) => {
          const on = f.dates === o.id
          return (
            <button
              key={o.id}
              role="radio"
              aria-checked={on}
              onClick={() => set({ dates: o.id })}
              className={`min-h-10 rounded-full border px-4 text-[15px] transition-colors ${on ? 'border-ink bg-ink text-ground' : 'border-line text-muted hover:border-muted'}`}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {f.dates === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[13px] text-muted">From</span>
            <input id="log-from" type="date" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })}
              className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-[16px]" />
          </label>
          <label className="block">
            <span className="text-[13px] text-muted">To</span>
            <input id="log-to" type="date" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })}
              className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-[16px]" />
          </label>
        </div>
      )}
    </div>
  )
}

/*
  One toggle per question, shown under the search box. All are on to start.
  Turn any combination on or off; the last one left on can't be turned off,
  so there's always something to show.
*/
export function QuestionToggles({ f, set }: { f: FilterState; set: (patch: Partial<FilterState>) => void }) {
  const toggle = (id: string) => {
    const on = f.questionIds.includes(id)
    if (on && f.questionIds.length === 1) return
    // keep the questions in their usual order
    set({ questionIds: ALL_QUESTIONS.filter((q) => (q === id ? !on : f.questionIds.includes(q))) })
  }
  return (
    <div role="group" aria-label="Questions to show" className="flex flex-wrap gap-2" dir="rtl">
      {QUESTIONS.map((q) => {
        const on = f.questionIds.includes(q.id)
        const locked = on && f.questionIds.length === 1
        return (
          <button
            key={q.id}
            onClick={() => toggle(q.id)}
            aria-pressed={on}
            aria-disabled={locked || undefined}
            title={locked ? 'At least one question stays on' : q.text}
            className={`flex min-h-10 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors ${
              on ? 'border-ink bg-ink text-ground' : 'border-line text-muted hover:border-muted'
            }`}
          >
            <span aria-hidden="true" className={`block h-1.5 w-1.5 rounded-full ${on ? 'bg-accent' : 'bg-line'}`} />
            <span lang="fa">{q.short}</span>
          </button>
        )
      })}
    </div>
  )
}
