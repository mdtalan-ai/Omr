import { CLAUDE_INSTRUCTIONS, QUESTIONS } from '../config/questions'
import { SLOTS, SLOT_INFO } from '../config/slots'
import type { Entry, ExportRecord, MediaItem } from '../db/db'
import { fmtDuration } from './media'
import { localDate, parseDay } from './time'

/*
  Builds the Markdown file you upload to a Claude chat.
  Text only: recordings appear as "[Voice, 1:24]" plus your summary, never the files.
*/

export type ExportType = ExportRecord['type']

export const TYPE_LABEL: Record<ExportType, string> = {
  everything: 'Everything',
  'since-last': 'Since last export',
  custom: 'Custom',
}

const qOrder = (id: string) => {
  const i = QUESTIONS.findIndex((q) => q.id === id)
  return i < 0 ? 99 : i
}

/** Oldest first: by day, then morning → night, then question order, then time. */
export function chronological(list: Entry[]): Entry[] {
  return [...list].sort(
    (a, b) => a.day.localeCompare(b.day) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || qOrder(a.questionId) - qOrder(b.questionId) || a.createdAt - b.createdAt,
  )
}

/** "Omr_2026-12-01_to_2026-12-20.md", or "Omr_2026-12-20.md" for a single day. */
export function fileNameFor(first: string, last: string): string {
  const clean = (s: string) => s.replace(/[^0-9-]/g, '')
  return first === last ? `Omr_${clean(first)}.md` : `Omr_${clean(first)}_to_${clean(last)}.md`
}

const fmtFileDay = new Intl.DateTimeFormat('en', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
const fmtFilePersian = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' })
const fmtStamp = (ms: number) => {
  const d = new Date(ms)
  return `${localDate(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
const hhmm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export const fmtShortDate = (ms: number) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(ms))

/** One answer as Markdown lines. */
function answerLines(e: Entry, media: MediaItem[], heading: string, edited = false): string[] {
  const out: string[] = [heading, '']
  out.push(`*${hhmm(e.createdAt)}${edited ? `, edited ${fmtStamp(e.updatedAt)}` : ''}*`, '')
  if (e.text.trim()) out.push(e.text.trim(), '')
  for (const m of media) {
    const tag = `[${m.kind === 'voice' ? 'Voice' : 'Video'}, ${fmtDuration(m.durationSec)}]`
    out.push(m.summary.trim() ? `${tag} ${m.summary.trim()}` : tag, '')
  }
  return out
}

export interface BuildInput {
  entries: Entry[] // the new entries in this file
  updates: Entry[] // older entries edited after they were exported
  media: Map<string, MediaItem[]>
  type: ExportType
  sinceMs?: number // for "since last export"
  exportedAt: number
}

export interface BuiltExport {
  text: string
  fileName: string
  first: string
  last: string
  days: number
  checkins: number
  count: number
}

export function buildExport({ entries, updates, media, type, sinceMs, exportedAt }: BuildInput): BuiltExport | null {
  const all = chronological([...entries, ...updates])
  if (!all.length) return null
  const first = all[0].day
  const last = all[all.length - 1].day
  const sorted = chronological(entries)
  const days = new Set(all.map((e) => e.day)).size
  const checkins = new Set(all.map((e) => e.checkinId)).size
  const label = (id: string) => QUESTIONS.find((q) => q.id === id)?.label

  const typeLine = type === 'since-last' && sinceMs ? `Since last export (${fmtShortDate(sinceMs)})` : TYPE_LABEL[type]
  const lines: string[] = [
    '# Omr journal export',
    '',
    `- Date range: ${first === last ? first : `${first} to ${last}`}`,
    `- Number of days: ${days}`,
    `- Number of check-ins: ${checkins}`,
    `- Export type: ${typeLine}`,
    `- Answers: ${entries.length}${updates.length ? ` new, plus ${updates.length} updated` : ''}`,
    `- Exported: ${fmtStamp(exportedAt)}`,
    '',
    '## Instructions',
    '',
    ...CLAUDE_INSTRUCTIONS.split('\n').map((l) => `> ${l}`),
    '',
    '---',
    '',
  ]

  // Group: date → time slot → question
  let day = ''
  let slot = ''
  for (const e of sorted) {
    if (e.day !== day) {
      day = e.day
      slot = ''
      lines.push(`## ${fmtFileDay.format(parseDay(day))} (${fmtFilePersian.format(parseDay(day))})`, '')
    }
    if (e.slot !== slot) {
      slot = e.slot
      lines.push(`### ${SLOT_INFO[e.slot].label} (${SLOT_INFO[e.slot].fa})`, '')
    }
    const lbl = label(e.questionId)
    lines.push(...answerLines(e, media.get(e.id) ?? [], `#### ${e.questionText}${lbl ? ` (${lbl})` : ''}`))
  }

  if (updates.length) {
    lines.push('---', '', '## Updates to earlier entries', '', 'These answers were already in an earlier export and have been edited since. This is the latest version.', '')
    for (const e of chronological(updates)) {
      const lbl = label(e.questionId)
      const head = `### ${e.day}, ${SLOT_INFO[e.slot].label}: ${e.questionText}${lbl ? ` (${lbl})` : ''}`
      lines.push(...answerLines(e, media.get(e.id) ?? [], head, true))
    }
  }

  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n', fileName: fileNameFor(first, last), first, last, days, checkins, count: entries.length }
}

/**
  Answers that changed after the last export they were in.
  These can be added to the next "Since last export" file as updates.
*/
export function editedAfterExport(entries: Entry[], exports: ExportRecord[]): Set<string> {
  const lastIn = new Map<string, number>() // entry id → time of the latest export that included it
  for (const x of exports) {
    for (const id of x.entryIds ?? []) if ((lastIn.get(id) ?? 0) < x.exportedAt) lastIn.set(id, x.exportedAt)
  }
  const out = new Set<string>()
  for (const e of entries) {
    const t = lastIn.get(e.id)
    if (t && e.updatedAt > t) out.add(e.id)
  }
  return out
}
