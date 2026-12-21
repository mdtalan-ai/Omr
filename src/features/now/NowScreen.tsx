import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { SLOTS, SLOT_INFO, type Slot } from '../../config/slots'
import { db } from '../../db/db'
import { useSettings } from '../../db/settings'
import { SlotGlyph, SlotSky } from '../../components/SlotSky'
import { dayKey, formatDayLong, formatPersianDay, slotAt, slotIndex } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { CheckinFlow } from './CheckinFlow'
import { DoneView } from './DoneView'
import { SavedMark } from './SavedMark'
import { backupDue } from '../settings/backupDue'

/*
  "Now": opens on the current time slot.
  - No check-in yet, or one left unfinished → the questions.
  - Already done → a calm summary, with "Add more".
*/
export function NowScreen() {
  const settings = useSettings()
  const now = useNow()
  const autoSlot = slotAt(now, settings)
  const day = dayKey(now, settings.dayStartMin)
  const [picked, setPicked] = useState<Slot | null>(null)
  const slot = picked ?? autoSlot

  // Every check-in today, to know which slots are done and which were missed.
  const today = useLiveQuery(() => db.checkins.where('day').equals(day).sortBy('startedAt'), [day])
  const inSlot = today?.filter((c) => c.slot === slot)
  const draft = inSlot?.find((c) => c.status === 'partial')
  const firstReal = useLiveQuery(() => db.entries.orderBy('createdAt').filter((e) => !e.isSample).first(), [])
  const needsBackup = backupDue(settings.lastBackupAt, firstReal?.createdAt)
  const done = inSlot?.filter((c) => c.status === 'done') ?? []

  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState(false)
  const [session, setSession] = useState(0) // bumps to start a fresh check-in

  // Changing slot resets "add more".
  useEffect(() => setAdding(false), [slot, day])

  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 1700)
    return () => clearTimeout(t)
  }, [saved])

  const statusOf = (s: Slot) => {
    const list = today?.filter((c) => c.slot === s) ?? []
    if (list.some((c) => c.status === 'done')) return 'done'
    if (list.length) return 'partial'
    if (slotIndex(s) < slotIndex(autoSlot)) return 'missed'
    return 'open'
  }

  let view: 'loading' | 'saved' | 'flow' | 'done' = 'loading'
  if (today) view = saved ? 'saved' : draft || adding || done.length === 0 ? 'flow' : 'done'

  return (
    <div data-slot={slot} className="min-h-dvh bg-mood transition-colors duration-700">
      <div className="mx-auto max-w-2xl md:px-6 md:pt-6">
        {/* Sky */}
        <div className="relative h-[34vh] min-h-[210px] max-h-[340px] overflow-hidden md:[clip-path:inset(0_round_28px)]">
          <AnimatePresence initial={false}>
            <motion.div key={slot} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
              <SlotSky slot={slot} />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Title and slot switcher */}
        <header className="px-5 pt-1 md:px-2">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.02em]">{SLOT_INFO[slot].label}</h1>
              <p className="mt-2 text-[15px] text-muted">
                {formatDayLong(day)}
                <span lang="fa" dir="rtl" className="ml-3 inline-block">{formatPersianDay(day)}</span>
              </p>
            </div>
          </div>

          <div role="radiogroup" aria-label="Time of day" className="mt-5 flex gap-2">
            {SLOTS.map((s) => {
              const st = statusOf(s)
              const active = s === slot
              return (
                <button
                  key={s}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPicked(s === autoSlot ? null : s)}
                  className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors ${
                    active ? 'border-ink bg-ink text-ground' : 'border-line text-ink hover:border-muted'
                  }`}
                >
                  <SlotGlyph slot={s} size={17} />
                  {SLOT_INFO[s].label}
                  {st === 'done' && <span aria-label="done" className={`block h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-ground' : 'bg-ink'}`} />}
                  {st === 'missed' && <span aria-label="missed today" className="block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                </button>
              )
            })}
          </div>
          {statusOf(slot) === 'missed' && view === 'flow' && !draft && (
            <p className="mt-3 text-[15px] text-accent">You missed this one today. You can still answer it now.</p>
          )}
        </header>

        <div className="px-5 pb-10 pt-8 md:px-2">
          {view === 'flow' && (
            <CheckinFlow
              key={`${day}-${slot}-${session}`}
              day={day}
              slot={slot}
              draft={draft}
              onDone={() => {
                setAdding(false)
                setSaved(true)
                setSession((n) => n + 1)
              }}
            />
          )}
          {view === 'saved' && <SavedMark />}
          {view === 'done' && <DoneView checkins={done} slot={slot} onAddMore={() => setAdding(true)} />}
          {needsBackup && view !== 'flow' && (
            <a href="#settings" className="mt-10 block rounded-2xl bg-surface px-4 py-3 text-[15px]">
              <span className="text-accent">Time for a backup.</span> <span className="text-muted">It's been over 14 days. Make one in Settings.</span>
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
