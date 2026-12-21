import { useState } from 'react'
import { SLOTS } from '../../config/slots'
import type { Checkin } from '../../db/db'
import { IconBack, IconNext } from '../../components/Icons'
import { localDate } from '../../lib/time'

/*
  A month calendar. Each day shows three dots (morning, midday, night),
  filled when that check-in was done. Tap a day to see just that day.
*/
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const fmtMonth = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })

export function Calendar({ checkins, today, selected, onPick }: { checkins: Checkin[]; today: string; selected?: string; onPick: (day: string) => void }) {
  const [month, setMonth] = useState(() => {
    const d = selected ? new Date(selected + 'T12:00') : new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1, 12)
  })

  // Which slots are done on each day.
  const done = new Map<string, Set<string>>()
  for (const c of checkins) {
    if (c.status !== 'done') continue
    if (!done.has(c.day)) done.set(c.day, new Set())
    done.get(c.day)!.add(c.slot)
  }

  const first = month
  const lead = (first.getDay() + 6) % 7 // blank cells before the 1st (week starts Monday)
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(lead).fill(null)]
  for (let i = 1; i <= count; i++) cells.push(localDate(new Date(first.getFullYear(), first.getMonth(), i, 12)))

  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1, 12))

  return (
    <div className="rounded-[24px] border border-line p-3 md:p-4">
      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} aria-label="Previous month" className="flex size-11 items-center justify-center rounded-full text-muted hover:text-ink"><IconBack /></button>
        <p className="text-[16px] font-semibold" aria-live="polite">{fmtMonth.format(month)}</p>
        <button onClick={() => shift(1)} aria-label="Next month" className="flex size-11 items-center justify-center rounded-full text-muted hover:text-ink"><IconNext /></button>
      </div>
      <div className="mt-1 grid grid-cols-7 text-center text-[12px] text-muted">
        {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, i) => {
          if (!day) return <span key={'b' + i} />
          const slots = done.get(day)
          const future = day > today
          const isSel = day === selected
          return (
            <button
              key={day}
              disabled={future}
              onClick={() => onPick(day)}
              aria-label={`${day}: ${slots?.size ?? 0} of 3 done`}
              aria-pressed={isSel}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[15px] transition-colors ${
                isSel ? 'bg-ink text-ground' : future ? 'text-muted/50' : 'hover:bg-ink/[0.05]'
              } ${day === today && !isSel ? 'font-semibold text-accent' : ''}`}
            >
              {Number(day.slice(8))}
              <span className="flex gap-[3px]">
                {SLOTS.map((s) => (
                  <span
                    key={s}
                    className={`block h-[5px] w-[5px] rounded-full ${
                      slots?.has(s) ? (isSel ? 'bg-ground' : 'bg-ink') : isSel ? 'bg-ground/30' : 'bg-line'
                    }`}
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
