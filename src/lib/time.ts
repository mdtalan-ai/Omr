import { SLOTS, type Slot } from '../config/slots'

/** Local date as YYYY-MM-DD (never toISOString, which uses UTC). */
export function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Parse YYYY-MM-DD as a local date at noon (safe from timezone shifts). */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

/** The journal day a moment belongs to. Before `dayStartMin` (4:00) it still counts as yesterday. */
export function dayKey(d: Date, dayStartMin: number): string {
  const mins = d.getHours() * 60 + d.getMinutes()
  if (mins >= dayStartMin) return localDate(d)
  const y = new Date(d)
  y.setDate(y.getDate() - 1)
  return localDate(y)
}

interface Times { dayStartMin: number; middayStartMin: number; nightStartMin: number }

/** Which slot a moment falls in. */
export function slotAt(d: Date, t: Times): Slot {
  const mins = d.getHours() * 60 + d.getMinutes()
  if (mins < t.dayStartMin) return 'night'
  if (mins < t.middayStartMin) return 'morning'
  if (mins < t.nightStartMin) return 'midday'
  return 'night'
}

export const slotIndex = (s: Slot) => SLOTS.indexOf(s)

export const minToHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const hhmmToMin = (s: string) => {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}

const fmtLong = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' })
const fmtShort = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' })
const fmtTime = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' })
const fmtPersian = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long' })

export const formatDayLong = (day: string) => fmtLong.format(parseDay(day))
export const formatDayShort = (day: string) => fmtShort.format(parseDay(day))
export const formatPersianDay = (day: string) => fmtPersian.format(parseDay(day))
export const formatTime = (ms: number) => fmtTime.format(new Date(ms))
