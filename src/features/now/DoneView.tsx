import { useLiveQuery } from 'dexie-react-hooks'
import { QUESTIONS } from '../../config/questions'
import { SLOT_INFO, type Slot } from '../../config/slots'
import { db, type Checkin } from '../../db/db'
import { MediaCard } from '../../components/media/MediaCard'
import { formatTime } from '../../lib/time'

/* Shown when this slot is already done today: what you wrote, and a way to add more. */
export function DoneView({ checkins, slot, onAddMore }: { checkins: Checkin[]; slot: Slot; onAddMore: () => void }) {
  const ids = checkins.map((c) => c.id)
  const entries = useLiveQuery(() => db.entries.where('checkinId').anyOf(ids).sortBy('createdAt'), [ids.join()])
  const media = useLiveQuery(() => db.media.where('entryId').anyOf(entries?.map((e) => e.id) ?? []).sortBy('createdAt'), [entries?.map((e) => e.id).join()])
  const lastDone = Math.max(...checkins.map((c) => c.completedAt ?? c.startedAt))

  return (
    <section>
      <p className="text-[17px]">
        {SLOT_INFO[slot].label} is done. You checked in at {formatTime(lastDone)}.
      </p>

      <div className="mt-8 space-y-7">
        {QUESTIONS.map((q) => {
          const answers = entries?.filter((e) => e.questionId === q.id) ?? []
          return (
            <div key={q.id}>
              <h3 lang="fa" dir="rtl" className="text-right text-[19px] font-semibold text-muted">
                {q.text}
              </h3>
              {answers.length ? (
                answers.map((e) => (
                  <div key={e.id}>
                    {e.text.trim() && (
                      <p dir="auto" className="mt-2 whitespace-pre-wrap text-[17px] leading-[1.75]">{e.text}</p>
                    )}
                    {media?.filter((m) => m.entryId === e.id).map((m) => (
                      <div key={m.id} className="mt-3"><MediaCard item={m} /></div>
                    ))}
                  </div>
                ))
              ) : (
                <p className="mt-2 text-right text-[15px] text-muted">Skipped</p>
              )}
            </div>
          )
        })}
      </div>

      <button onClick={onAddMore} className="mt-10 min-h-12 rounded-full border border-line px-6 text-[16px] font-medium hover:border-ink">
        Add more
      </button>
    </section>
  )
}
