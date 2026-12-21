import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, type MediaItem } from '../../db/db'
import { useSettings } from '../../db/settings'
import { EmptyState } from '../../components/EmptyState'
import { IconCalendar, IconFilter, IconSearch } from '../../components/Icons'
import { Segmented } from '../../components/Segmented'
import { editedAfterExport } from '../../lib/exportFile'
import { normalize } from '../../lib/search'
import { dayKey } from '../../lib/time'
import { Calendar } from './Calendar'
import { EntrySheet } from './EntrySheet'
import { DateFilter, NO_FILTERS, QuestionToggles, datesActive, hasFilters, rangeOf, someQuestionsOff, type FilterState } from './Filters'
import { AllView, ByDayView, BySlotView } from './views'

type View = 'all' | 'day' | 'slot'
const VIEWS = [
  { id: 'all' as const, label: 'All' },
  { id: 'day' as const, label: 'By day' },
  { id: 'slot' as const, label: 'By time of day' },
]

// Remember the view and filters while you move between tabs.
let remembered: { view: View; filters: FilterState; showCal: boolean } = { view: 'all', filters: NO_FILTERS, showCal: false }

export function LogScreen() {
  const settings = useSettings()
  const [view, setView] = useState<View>(remembered.view)
  const [f, setF] = useState<FilterState>(remembered.filters)
  const [showCal, setShowCal] = useState(remembered.showCal)
  // Phone: filters fold away behind a button; open at first if some are on.
  const [showFilters, setShowFilters] = useState(() => someQuestionsOff(remembered.filters) || datesActive(remembered.filters))
  const [openId, setOpenId] = useState<string | null>(null)
  useEffect(() => { remembered = { view, filters: f, showCal } }, [view, f, showCal])

  const set = (patch: Partial<FilterState>) => setF((old) => ({ ...old, ...patch }))

  const entries = useLiveQuery(() => db.entries.orderBy('createdAt').reverse().toArray())
  const mediaList = useLiveQuery(() => db.media.toArray())
  const checkins = useLiveQuery(() => db.checkins.toArray())
  const exports = useLiveQuery(() => db.exports.toArray())
  const edited = useMemo(() => editedAfterExport(entries ?? [], exports ?? []), [entries, exports])

  const media = useMemo(() => {
    const m = new Map<string, MediaItem[]>()
    for (const x of mediaList ?? []) {
      if (!m.has(x.entryId)) m.set(x.entryId, [])
      m.get(x.entryId)!.push(x)
    }
    return m
  }, [mediaList])

  const today = dayKey(new Date(), settings.dayStartMin)
  const range = rangeOf(f, today)

  // Apply search and filters. Search looks in your text and in recording summaries.
  const filtered = useMemo(() => {
    const words = normalize(f.search.trim()).split(/\s+/).filter(Boolean)
    return (entries ?? []).filter((e) => {
      if (!f.questionIds.includes(e.questionId)) return false
      if (range.from && e.day < range.from) return false
      if (range.to && e.day > range.to) return false
      if (words.length) {
        const hay = normalize([e.text, ...(media.get(e.id) ?? []).map((m) => m.summary)].join(' '))
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    })
  }, [entries, media, f, range.from, range.to])

  if (!entries || !checkins) return null

  const filtering = hasFilters(f)
  const narrowed = someQuestionsOff(f) || datesActive(f)
  const pickedDay = f.dates === 'custom' && f.from && f.from === f.to ? f.from : undefined
  const props = { entries: filtered, media, checkins, filtering, onOpen: setOpenId, edited }

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-[max(env(safe-area-inset-top),24px)] md:px-8 md:pt-12">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.02em]">Log</h1>
        <button
          onClick={() => setShowCal((v) => !v)}
          aria-pressed={showCal}
          className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] ${showCal ? 'border-ink bg-ink text-ground' : 'border-line'}`}
        >
          <IconCalendar size={19} /> Calendar
        </button>
      </div>

      {!entries.length ? (
        <EmptyState line="Your answers will gather here, one morning at a time." />
      ) : (
        <>
          <AnimatePresence initial={false}>
            {showCal && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-5">
                  <Calendar
                    checkins={checkins}
                    today={today}
                    selected={pickedDay}
                    onPick={(day) => {
                      if (pickedDay === day) set({ dates: 'all', from: '', to: '' })
                      else {
                        set({ dates: 'custom', from: day, to: day })
                        setView('day')
                      }
                    }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-6">
            <Segmented label="Log view" value={view} options={VIEWS} onChange={setView} />
          </div>

          {/* Search, and a Filters button that opens the question and date filters (always open on larger screens). */}
          <div className="mt-4 flex gap-2">
            <label className="relative block flex-1">
              <span className="sr-only">Search</span>
              <span className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted"><IconSearch size={19} /></span>
              <input
                id="log-search"
                type="search"
                dir="auto"
                value={f.search}
                onChange={(e) => set({ search: e.target.value })}
                placeholder="Search"
                className="block min-h-12 w-full rounded-full border border-line bg-surface ps-11 pe-4 text-[16px] placeholder:text-muted/80 focus:border-ink focus:outline-none"
              />
            </label>
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="log-filters"
              className={`relative flex min-h-12 items-center gap-2 rounded-full border px-4 text-[15px] md:hidden ${showFilters ? 'border-ink' : 'border-line'}`}
            >
              <IconFilter size={18} /> Filters
              {narrowed && <span aria-label="filters on" className="absolute end-2.5 top-2.5 size-2 rounded-full bg-accent" />}
            </button>
          </div>

          <div id="log-filters" className={`${showFilters ? 'block' : 'hidden'} md:block`}>
            {/* Which questions to include: all on by default, any combination. */}
            <div className="mt-3">
              <QuestionToggles f={f} set={set} />
            </div>
            {/* Date range: all dates by default. */}
            <div className="mt-3">
              <DateFilter f={f} set={set} />
            </div>
          </div>

          {filtering && (
            <p className="mt-4 flex items-center justify-between text-[14px] text-muted" aria-live="polite">
              {filtered.length} {filtered.length === 1 ? 'answer' : 'answers'}
              <button onClick={() => setF(NO_FILTERS)} className="min-h-11 px-2 text-ink underline underline-offset-4">Clear all</button>
            </p>
          )}

          <div className="mt-6">
            {!filtered.length ? (
              <EmptyState line="No answers match. Try other words or clear the filters." />
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
                  {view === 'all' && <AllView {...props} />}
                  {view === 'day' && <ByDayView {...props} />}
                  {view === 'slot' && <BySlotView {...props} />}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </>
      )}

      <EntrySheet id={openId} media={openId ? media.get(openId) : undefined} editedAfterExport={!!openId && edited.has(openId)} onClose={() => setOpenId(null)} />
    </div>
  )
}
