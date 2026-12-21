import Dexie, { type EntityTable } from 'dexie'
import type { Slot } from '../config/slots'

/*
  Omr's local database (IndexedDB, through Dexie).
  Everything stays on this device. Ids are random UUIDs, so a backup restored
  on another device can be merged without creating duplicates.
*/

/** One sitting of the three questions, e.g. "Morning check-in on 2026-12-20". */
export interface Checkin {
  id: string
  day: string // journal day, YYYY-MM-DD (a day starts at 4:00 by default)
  slot: Slot
  startedAt: number // exact timestamp (ms)
  completedAt?: number
  status: 'partial' | 'done'
  step: number // which question you were on, to resume a partial check-in
  isSample?: boolean
}

/** One answer to one question. */
export interface Entry {
  id: string
  checkinId: string
  day: string
  slot: Slot
  questionId: string
  questionText: string // the question as it was asked, kept even if you edit questions later
  text: string
  createdAt: number
  updatedAt: number
  isSample?: boolean
}

/** A voice or video recording attached to an answer (used from Stage 3). */
export interface MediaItem {
  id: string
  entryId: string
  kind: 'voice' | 'video'
  blob?: Blob // removed when you delete an old video but keep its summary
  mimeType: string
  durationSec: number
  summary: string
  createdAt: number
}

/** A record of each export (used from Stage 4). */
export interface ExportRecord {
  id: string
  exportedAt: number
  type: 'everything' | 'since-last' | 'custom'
  rangeStart: string
  rangeEnd: string
  entryCount: number
  fileName: string
  updateCount?: number // edited older entries included as updates
  entryIds?: string[] // exactly which answers were in the file
}

export interface SettingRow {
  key: string
  value: unknown
}

class OmrDB extends Dexie {
  checkins!: EntityTable<Checkin, 'id'>
  entries!: EntityTable<Entry, 'id'>
  media!: EntityTable<MediaItem, 'id'>
  exports!: EntityTable<ExportRecord, 'id'>
  settings!: EntityTable<SettingRow, 'key'>

  constructor() {
    super('omr')
    // Listed fields are indexed (searchable quickly). Other fields are still stored.
    this.version(1).stores({
      checkins: 'id, day, slot, [day+slot], startedAt',
      entries: 'id, checkinId, day, slot, questionId, createdAt, updatedAt',
      media: 'id, entryId, kind, createdAt',
      exports: 'id, exportedAt',
      settings: 'key',
    })
  }
}

export const db = new OmrDB()

/** Random id. crypto.randomUUID needs HTTPS, so fall back on older/insecure pages. */
export function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function' && isSecureContext) return crypto.randomUUID()
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}
