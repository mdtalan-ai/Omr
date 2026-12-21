import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { QUESTIONS } from '../../config/questions'
import { SLOT_INFO } from '../../config/slots'
import { db, type MediaItem } from '../../db/db'
import { deleteEntry, updateEntryText } from '../../db/entries'
import { MediaCard } from '../../components/media/MediaCard'
import { Sheet } from '../../components/Sheet'
import { SlotGlyph } from '../../components/SlotSky'
import { formatDayLong, formatPersianDay, formatTime } from '../../lib/time'

/*
  One answer in full: the question, your text, and any recordings with their summaries.
  Edit changes the text. Delete asks first.
  Recordings can be played, summarised or deleted here too.
*/
export function EntrySheet({ id, media, editedAfterExport, onClose }: { id: string | null; media?: MediaItem[]; editedAfterExport?: boolean; onClose: () => void }) {
  const entry = useLiveQuery(() => (id ? db.entries.get(id) : undefined), [id])
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view')
  const [draft, setDraft] = useState('')

  useEffect(() => setMode('view'), [id])

  const label = QUESTIONS.find((q) => q.id === entry?.questionId)?.label ?? ''

  return (
    <Sheet open={!!id && !!entry} onClose={onClose} label="Answer">
      {entry && (
        <article>
          <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-muted">
            <SlotGlyph slot={entry.slot} size={16} />
            <span>{SLOT_INFO[entry.slot].label}</span>
            <span>{formatDayLong(entry.day)}</span>
            <span lang="fa" dir="rtl">{formatPersianDay(entry.day)}</span>
            <span>{formatTime(entry.createdAt)}</span>
          </p>
          <h2 lang="fa" dir="rtl" className="mt-4 text-right text-[26px] font-semibold leading-[1.5]">{entry.questionText}</h2>
          <p className="text-right text-[13px] text-muted">{label}</p>

          {mode === 'edit' ? (
            <textarea
              id="entry-edit"
              dir="auto"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={6}
              autoFocus
              className="mt-5 block w-full resize-y rounded-2xl border border-line bg-ground p-4 text-[18px] leading-[1.7] focus:border-ink focus:outline-none"
            />
          ) : entry.text.trim() ? (
            <p dir="auto" className="mt-5 whitespace-pre-wrap text-[18px] leading-[1.8]">{entry.text}</p>
          ) : (
            <p className="mt-5 text-[15px] text-muted">No text for this answer.</p>
          )}

          {!!media?.length && (
            <div className="mt-6 space-y-3">
              {media.map((m) => <MediaCard key={m.id} item={m} />)}
            </div>
          )}

          {editedAfterExport && mode === 'view' ? (
            <p className="mt-4 text-[14px] text-accent">Edited after export. You can include it as an update in your next "Since last export" file.</p>
          ) : entry.updatedAt - entry.createdAt > 60_000 && mode === 'view' && (
            <p className="mt-4 text-[13px] text-muted">Edited {formatTime(entry.updatedAt)}</p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            {mode === 'view' && (
              <>
                <button onClick={() => { setDraft(entry.text); setMode('edit') }} className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground">Edit</button>
                <button onClick={() => setMode('confirm')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Delete</button>
              </>
            )}
            {mode === 'edit' && (
              <>
                <button
                  disabled={!draft.trim() && !media?.length}
                  onClick={async () => { await updateEntryText(entry.id, draft); setMode('view') }}
                  className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground disabled:opacity-40"
                >
                  Save changes
                </button>
                <button onClick={() => setMode('view')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Cancel</button>
              </>
            )}
            {mode === 'confirm' && (
              <div className="w-full rounded-2xl border border-line p-4" role="alertdialog" aria-label="Delete this answer?">
                <p className="text-[16px]">Delete this answer{media?.length ? ' and its recordings' : ''}? This can't be undone.</p>
                <div className="mt-4 flex gap-3">
                  <button onClick={async () => { await deleteEntry(entry.id); onClose() }} className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground">Delete answer</button>
                  <button autoFocus onClick={() => setMode('view')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Keep it</button>
                </div>
              </div>
            )}
          </div>
        </article>
      )}
    </Sheet>
  )
}
