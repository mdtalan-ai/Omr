import { useEffect, useRef, useState } from 'react'
import { fmtDuration } from '../../lib/media'
import { useObjectUrl } from '../../lib/useObjectUrl'

/*
  Audio player with our own controls. It uses the duration we measured while
  recording, because some browsers save voice files without one.
*/
export function AudioPlayer({ blob, duration }: { blob: Blob; duration: number }) {
  const url = useObjectUrl(blob)
  const ref = useRef<HTMLAudioElement>(null)
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => () => ref.current?.pause(), [])

  const toggle = async () => {
    const a = ref.current
    if (!a) return
    if (a.paused) {
      if (a.ended || t >= duration - 0.05) a.currentTime = 0
      try { await a.play() } catch { /* the browser refused; nothing to do */ }
    } else a.pause()
  }

  return (
    <div className="flex items-center gap-3">
      <audio
        ref={ref}
        src={url}
        preload="metadata"
        onTimeUpdate={(e) => setT(Math.min(e.currentTarget.currentTime, duration))}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setT(duration) }}
      />
      <button
        onClick={toggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-ground"
      >
        {playing ? (
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor" /></svg>
        )}
      </button>
      <input
        type="range"
        aria-label="Position"
        min={0}
        max={duration || 1}
        step={0.1}
        value={t}
        onChange={(e) => {
          const v = Number(e.target.value)
          setT(v)
          if (ref.current) ref.current.currentTime = v
        }}
        className="h-11 flex-1 accent-[var(--ink)]"
      />
      <span className="w-[86px] shrink-0 text-end text-[13px] tabular-nums text-muted">
        {fmtDuration(t)} / {fmtDuration(duration)}
      </span>
    </div>
  )
}

/* Video with the phone's own controls. `#t=0.1` makes iPhone show the first frame instead of black. */
export function VideoPlayer({ blob }: { blob: Blob }) {
  const url = useObjectUrl(blob)
  if (!url) return null
  return <video src={url + '#t=0.1'} controls playsInline preload="metadata" className="block max-h-[60vh] w-full rounded-2xl bg-black" />
}
