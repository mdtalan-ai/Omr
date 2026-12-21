import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Recording, explainError, fmtDuration, recordingBlocker, stopStream } from '../../lib/media'
import { AudioPlayer } from './Players'

/*
  Voice recorder, shown under the answer box.
  Tap the big button to record → pause / resume → Done → listen back → Save, Re-record or Discard.
  While recording, a soft ring around the button breathes with your voice.
  The first time, a short note explains why the microphone is needed, before the phone asks.
*/
type Phase = 'idle' | 'starting' | 'recording' | 'paused' | 'review' | 'saving'

export function VoiceRecorder({ explained, onExplained, onSave, onClose }: {
  explained: boolean
  onExplained: () => void
  onSave: (blob: Blob, mime: string, durationSec: number) => Promise<void>
  onClose: () => void
}) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState(recordingBlocker())
  const [secs, setSecs] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; mime: string; durationSec: number } | null>(null)
  const reduce = useReducedMotion()

  const stream = useRef<MediaStream | null>(null)
  const rec = useRef<Recording | null>(null)
  const audioCtx = useRef<AudioContext | null>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const raf = useRef(0)

  const cleanup = () => {
    cancelAnimationFrame(raf.current)
    rec.current?.cancel()
    rec.current = null
    stopStream(stream.current)
    stream.current = null
    void audioCtx.current?.close().catch(() => {})
    audioCtx.current = null
  }
  useEffect(() => cleanup, [])

  const start = async () => {
    setError(null)
    setPhase('starting')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      onExplained()
      stream.current = s
      const r = new Recording(s, 'voice')
      rec.current = r
      // Measure loudness for the breathing ring.
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      audioCtx.current = ctx
      const an = ctx.createAnalyser()
      an.fftSize = 512
      ctx.createMediaStreamSource(s).connect(an)
      const buf = new Uint8Array(an.fftSize)
      const tick = () => {
        setSecs(r.seconds)
        if (ring.current && !reduce) {
          an.getByteTimeDomainData(buf)
          let sum = 0
          for (const v of buf) sum += ((v - 128) / 128) ** 2
          const level = r.state === 'recording' ? Math.min(1, Math.sqrt(sum / buf.length) * 3) : 0
          // a gentle breath: never more than a quarter bigger, always see-through
          ring.current.style.transform = `scale(${1 + level * 0.22})`
          ring.current.style.opacity = String(0.14 + level * 0.22)
        }
        raf.current = requestAnimationFrame(tick)
      }
      r.start()
      setPhase('recording')
      tick()
    } catch (e) {
      cleanup()
      setError(explainError(e, 'voice'))
      setPhase('idle')
    }
  }

  const pause = () => { rec.current?.pause(); setPhase('paused') }
  const resume = () => { rec.current?.resume(); setPhase('recording') }

  const finish = async () => {
    const r = rec.current
    if (!r) return
    cancelAnimationFrame(raf.current)
    const out = await r.stop()
    rec.current = null
    stopStream(stream.current)
    stream.current = null
    void audioCtx.current?.close().catch(() => {})
    audioCtx.current = null
    setResult(out)
    setPhase('review')
  }

  const save = async () => {
    if (!result) return
    setPhase('saving')
    await onSave(result.blob, result.mime, result.durationSec)
    onClose()
  }

  const live = phase === 'recording' || phase === 'paused'

  return (
    <div data-nopan className="rounded-[24px] border border-line bg-surface p-4" aria-label="Voice recorder" role="group">
      {phase === 'review' || phase === 'saving' ? (
        <>
          <p className="text-[14px] text-muted">Listen back</p>
          <div className="mt-2">{result && <AudioPlayer blob={result.blob} duration={result.durationSec} />}</div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={save} disabled={phase === 'saving'} className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground disabled:opacity-50">Save recording</button>
            <button onClick={() => { setResult(null); setSecs(0); void start() }} className="min-h-12 rounded-full border border-line px-5 text-[16px]">Re-record</button>
            <button onClick={onClose} className="min-h-12 rounded-full px-4 text-[16px] text-muted hover:text-ink">Discard</button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center text-center">
          {!explained && phase === 'idle' && !error && (
            <p className="mb-4 max-w-xs text-[15px] text-muted">Your phone will ask to use the microphone. Recordings stay on this device.</p>
          )}
          {error && <p className="mb-4 max-w-sm text-[15px] text-accent">{error}</p>}

          {/* Big record button with the breathing ring */}
          <div className="relative my-2 flex size-28 items-center justify-center">
            {live && (
              <span
                ref={ring}
                aria-hidden="true"
                className={`absolute inset-0 rounded-full bg-accent transition-[transform,opacity] duration-100 ${reduce ? 'opacity-30' : ''}`}
                style={{ opacity: 0.14 }}
              />
            )}
            <button
              onClick={phase === 'idle' ? start : phase === 'recording' ? pause : phase === 'paused' ? resume : undefined}
              disabled={phase === 'starting' || (!!recordingBlocker())}
              aria-label={phase === 'idle' ? 'Start recording' : phase === 'recording' ? 'Pause' : 'Resume'}
              className="relative flex size-20 items-center justify-center rounded-full bg-ink text-ground disabled:opacity-40"
            >
              {phase === 'recording' ? (
                <svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
              ) : phase === 'paused' ? (
                <svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="#e5484d" /></svg>
              ) : (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
              )}
            </button>
          </div>

          <p className="mt-3 text-[22px] font-medium tabular-nums" aria-live="off">{fmtDuration(secs)}</p>
          <p className="text-[14px] text-muted" aria-live="polite">
            {phase === 'idle' ? 'Tap to record' : phase === 'starting' ? 'Starting…' : phase === 'recording' ? 'Recording. Tap to pause' : 'Paused'}
          </p>

          <div className="mt-4 flex gap-2">
            {live && <button onClick={finish} className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground">Done</button>}
            <button onClick={() => { cleanup(); onClose() }} className="min-h-12 rounded-full px-4 text-[16px] text-muted hover:text-ink">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}
