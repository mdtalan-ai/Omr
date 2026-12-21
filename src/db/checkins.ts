import type { Question } from '../config/questions'
import type { Slot } from '../config/slots'
import { db, newId, type Checkin } from './db'

/** Start a new check-in (called the moment you first type or press Next). */
export async function startCheckin(day: string, slot: Slot): Promise<Checkin> {
  const c: Checkin = { id: newId(), day, slot, startedAt: Date.now(), status: 'partial', step: 0 }
  await db.checkins.add(c)
  return c
}

/** Save the text answer for one question. */
export async function saveAnswer(checkin: Checkin, q: Question, text: string) {
  const existing = await db.entries.where('checkinId').equals(checkin.id).filter((e) => e.questionId === q.id).first()
  const now = Date.now()
  if (existing) {
    // An emptied answer is removed, unless it still has recordings.
    const hasMedia = (await db.media.where('entryId').equals(existing.id).count()) > 0
    if (!text.trim() && !hasMedia) await db.entries.delete(existing.id)
    else await db.entries.update(existing.id, { text, updatedAt: now })
  } else if (text.trim()) {
    await db.entries.add({
      id: newId(),
      checkinId: checkin.id,
      day: checkin.day,
      slot: checkin.slot,
      questionId: q.id,
      questionText: q.text,
      text,
      createdAt: now,
      updatedAt: now,
    })
  }
}

/** Remember which question you're on, so a partial check-in can resume. */
export const setStep = (id: string, step: number) => db.checkins.update(id, { step })

export const completeCheckin = (id: string) => db.checkins.update(id, { status: 'done', completedAt: Date.now() })
