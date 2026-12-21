import { useEffect, useRef, useState } from 'react'
import type { MediaItem } from '../../db/db'
import { deleteMedia, updateSummary } from '../../db/media'
import { fmtDuration } from '../../lib/media'
import { IconClose, IconVideo, IconVoice } from '../Icons'
import { AudioPlayer, VideoPlayer } from './Players'

/*
  One saved recording: player, optional short summary, and delete.
  The summary saves as you type and is what goes into the export for Claude.
*/
export function MediaCard({ item }: { item: MediaItem }) {
  const [summary, setSummary] = useState(item.summary)
  const [confirm, setConfirm] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef(item.summary)

  // Save the summary after a short pause in typing, and when the card goes away.
  const save = () => {
    clearTimeout(timer.current)
    if (latest.current !== item.summary) void updateSummary(item.id, item.entryId, latest.current)
  }
  useEffect(() => () => save(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const label = item.kind === 'voice' ? 'Voice' : 'Video'

  return (
    <div className="rounded-[20px] border border-line bg-surface p-3">
      <div className="flex items-center gap-2 ps-1 text-[14px] text-muted">
        {item.kind === 'voice' ? <IconVoice size={17} /> : <IconVideo size={17} />}
        <span>{label}, {fmtDuration(item.durationSec)}</span>
        <button onClick={() => setConfirm(true)} aria-label={`Delete ${label.toLowerCase()} recording`} className="ms-auto flex size-11 items-center justify-center rounded-full hover:text-ink">
          <IconClose size={18} />
        </button>
      </div>

      {confirm ? (
        <div className="px-1 pb-1" role="alertdialog" aria-label="Delete recording?">
          <p className="text-[15px]">Delete this recording? This can't be undone.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => deleteMedia(item.id)} className="min-h-11 rounded-full bg-ink px-5 text-[15px] font-medium text-ground">Delete recording</button>
            <button autoFocus onClick={() => setConfirm(false)} className="min-h-11 rounded-full border border-line px-5 text-[15px]">Keep it</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-1">
            {item.blob ? (
              item.kind === 'voice' ? <AudioPlayer blob={item.blob} duration={item.durationSec} /> : <VideoPlayer blob={item.blob} />
            ) : (
              <p className="px-1 py-2 text-[14px] text-muted">The video file was removed to save space. Its summary is kept.</p>
            )}
          </div>
          <label className="mt-2 block">
            <span className="sr-only">Short summary</span>
            <textarea
              dir="auto"
              rows={2}
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value)
                latest.current = e.target.value
                clearTimeout(timer.current)
                timer.current = setTimeout(save, 500)
              }}
              onBlur={save}
              placeholder="Short summary (included in your export)"
              className="block w-full resize-none rounded-xl border border-transparent bg-ground px-3 py-2.5 text-[16px] leading-[1.6] placeholder:text-muted/70 focus:border-line focus:outline-none [field-sizing:content]"
            />
          </label>
        </>
      )}
    </div>
  )
}
