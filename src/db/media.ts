import type { Question } from '../config/questions'
import type { MediaKind } from '../lib/media'
import { db, newId, type Checkin, type Entry } from './db'

/** Find this question's answer in a check-in, or create an empty one (for a recording with no text). */
export async function ensureEntry(checkin: Checkin, q: Question): Promise<Entry> {
  const existing = await db.entries.where('checkinId').equals(checkin.id).filter((e) => e.questionId === q.id).first()
  if (existing) return existing
  const now = Date.now()
  const e: Entry = {
    id: newId(), checkinId: checkin.id, day: checkin.day, slot: checkin.slot,
    questionId: q.id, questionText: q.text, text: '', createdAt: now, updatedAt: now,
  }
  await db.entries.add(e)
  return e
}

export async function addMedia(entryId: string, kind: MediaKind, blob: Blob, mimeType: string, durationSec: number) {
  await db.media.add({ id: newId(), entryId, kind, blob, mimeType, durationSec, summary: '', createdAt: Date.now() })
}

/** Save the short summary of a recording. Also marks the answer as changed (for exports). */
export async function updateSummary(mediaId: string, entryId: string, summary: string) {
  await db.transaction('rw', db.media, db.entries, async () => {
    await db.media.update(mediaId, { summary })
    await db.entries.update(entryId, { updatedAt: Date.now() })
  })
}

/** Delete one recording. If the answer is then empty (no text, no recordings), remove it too. */
export async function deleteMedia(mediaId: string) {
  await db.transaction('rw', db.media, db.entries, async () => {
    const m = await db.media.get(mediaId)
    if (!m) return
    await db.media.delete(mediaId)
    const e = await db.entries.get(m.entryId)
    const left = await db.media.where('entryId').equals(m.entryId).count()
    if (e && !e.text.trim() && left === 0) await db.entries.delete(e.id)
    else if (e) await db.entries.update(e.id, { updatedAt: Date.now() })
  })
}
