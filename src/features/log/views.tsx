import { QUESTIONS } from '../../config/questions'
import { SLOTS, SLOT_INFO, type Slot } from '../../config/slots'
import type { Checkin, Entry, MediaItem } from '../../db/db'
import { IconText, IconVideo, IconVoice } from '../../components/Icons'
import { SlotGlyph } from '../../components/SlotSky'
import { formatDayLong, formatDayShort, formatPersianDay, formatTime } from '../../lib/time'

/*
  The three ways to look at your entries:
  - AllView: every answer, newest first
  - ByDayView: each day with its Morning / Midday / Night sessions as small cards
  - BySlotView: all mornings together, all middays, all nights
*/

export interface ViewProps {
  entries: Entry[] // already filtered, newest first
  media: Map<string, MediaItem[]> // recordings per entry id
  checkins: Checkin[]
  filtering: boolean
  onOpen: (id: string) => void
  edited: Set<string> // answers changed after they were exported
}

const qLabel = (id: string) => QUESTIONS.find((q) => q.id === id)?.label ?? id
const qOrder = (id: string) => QUESTIONS.findIndex((q) => q.id === id)

/** Small text / voice / video icons showing what an answer contains. */
export function KindIcons({ entry, media, edited }: { entry: Entry; media?: MediaItem[]; edited?: boolean }) {
  const voice = media?.some((m) => m.kind === 'voice')
  const video = media?.some((m) => m.kind === 'video')
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-muted">
      {edited && <span title="Edited after export" aria-label="edited after export" className="text-accent">Edited</span>}
      {entry.text.trim() && <span title="Text" aria-label="text"><IconText size={15} /></span>}
      {voice && <span title="Voice" aria-label="voice"><IconVoice size={15} /></span>}
      {video && <span title="Video" aria-label="video"><IconVideo size={15} /></span>}
    </span>
  )
}

function Preview({ e }: { e: Entry }) {
  return e.text.trim() ? (
    <p dir="auto" className="mt-1 line-clamp-3 whitespace-pre-wrap text-[17px] leading-[1.7]">{e.text}</p>
  ) : (
    <p className="mt-1 text-[15px] text-muted">Recording only</p>
  )
}

/** One answer in a list. Tapping it opens the detail. */
function EntryRow({ e, media, onOpen, showDate, showSlot = true, edited }: { e: Entry; media?: MediaItem[]; onOpen: (id: string) => void; showDate?: boolean; showSlot?: boolean; edited?: boolean }) {
  return (
    <li>
      <button onClick={() => onOpen(e.id)} className="block w-full border-b border-line/70 py-4 text-start hover:bg-ink/[0.025]">
        <span className="flex items-center gap-2 whitespace-nowrap text-[13px] text-muted">
          {showSlot && <span className="shrink-0"><SlotGlyph slot={e.slot} size={15} /></span>}
          {showSlot && <span className="shrink-0">{SLOT_INFO[e.slot].label}</span>}
          {showDate && <span className="shrink-0">{formatDayShort(e.day)}</span>}
          <span className="shrink-0">{formatTime(e.createdAt)}</span>
          <span className="ms-auto min-w-0 truncate">{qLabel(e.questionId)}</span>
          <KindIcons entry={e} media={media} edited={edited} />
        </span>
        <Preview e={e} />
      </button>
    </li>
  )
}

function DayHeading({ day }: { day: string }) {
  return (
    <h2 className="flex items-baseline justify-between gap-3 border-b border-line pb-2 text-[17px] font-semibold">
      {formatDayLong(day)}
      <span lang="fa" dir="rtl" className="text-[14px] font-normal text-muted">{formatPersianDay(day)}</span>
    </h2>
  )
}

/** Groups items by a key, keeping their order. */
function groupBy<T>(list: T[], key: (x: T) => string): [string, T[]][] {
  const map = new Map<string, T[]>()
  for (const x of list) {
    const k = key(x)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(x)
  }
  return [...map]
}

export function AllView({ entries, media, onOpen, edited }: ViewProps) {
  return (
    <ul>
      {entries.map((e) => (
        <EntryRow key={e.id} e={e} media={media.get(e.id)} onOpen={onOpen} showDate edited={edited.has(e.id)} />
      ))}
    </ul>
  )
}

export function ByDayView({ entries, media, checkins, filtering, onOpen, edited }: ViewProps) {
  const days = groupBy(entries, (e) => e.day)
  return (
    <div className="space-y-10">
      {days.map(([day, list]) => (
        <section key={day}>
          <DayHeading day={day} />
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {SLOTS.map((slot) => {
              const inSlot = list.filter((e) => e.slot === slot).sort((a, b) => qOrder(a.questionId) - qOrder(b.questionId) || a.createdAt - b.createdAt)
              if (!inSlot.length) {
                if (filtering) return null
                const partial = checkins.some((c) => c.day === day && c.slot === slot)
                return <SlotCard key={slot} slot={slot} empty={partial ? 'Started, nothing written yet' : 'Not answered'} />
              }
              return (
                <SlotCard key={slot} slot={slot} time={formatTime(inSlot[0].createdAt)}>
                  {inSlot.map((e) => (
                    <button key={e.id} onClick={() => onOpen(e.id)} className="block w-full rounded-xl px-2 py-2 text-start hover:bg-ink/[0.04]">
                      <span className="flex items-center justify-between gap-2 text-[13px] text-muted">
                        {qLabel(e.questionId)}
                        <KindIcons entry={e} media={media.get(e.id)} edited={edited.has(e.id)} />
                      </span>
                      <span dir="auto" className="mt-0.5 line-clamp-2 block text-[16px] leading-[1.65]">{e.text || 'Recording only'}</span>
                    </button>
                  ))}
                </SlotCard>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

/* A small card for one session. Each slot keeps its own soft mood colour. */
function SlotCard({ slot, time, empty, children }: { slot: Slot; time?: string; empty?: string; children?: React.ReactNode }) {
  return (
    <div data-slot={slot} className={`rounded-[20px] bg-mood p-3 ${empty ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-2 px-2 pb-1 text-[14px] font-medium">
        <SlotGlyph slot={slot} size={16} />
        {SLOT_INFO[slot].label}
        {time && <span className="ms-auto font-normal text-muted">{time}</span>}
      </div>
      {empty ? <p className="px-2 pb-1 text-[14px] text-muted">{empty}</p> : children}
    </div>
  )
}

export function BySlotView({ entries, media, onOpen, edited }: ViewProps) {
  return (
    <div className="space-y-12">
      {SLOTS.map((slot) => {
        const list = entries.filter((e) => e.slot === slot)
        if (!list.length) return null
        return (
          <section key={slot} data-slot={slot}>
            <h2 className="flex items-center gap-2.5 rounded-2xl bg-mood px-4 py-3 text-[19px] font-semibold">
              <SlotGlyph slot={slot} size={20} />
              {SLOT_INFO[slot].label}
              <span className="ms-auto text-[14px] font-normal text-muted">{list.length} {list.length === 1 ? 'answer' : 'answers'}</span>
            </h2>
            <ul className="mt-1">
              {list.map((e) => (
                <EntryRow key={e.id} e={e} media={media.get(e.id)} onOpen={onOpen} showDate showSlot={false} edited={edited.has(e.id)} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
