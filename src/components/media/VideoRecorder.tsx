import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Recording, explainError, fmtDuration, recordingBlocker, stopStream } from '../../lib/media'
import { useObjectUrl } from '../../lib/useObjectUrl'
import { IconClose } from '../Icons'

/*
  Full-screen video recorder.
  Live preview → record / stop → watch it back → Use video or Retake.
  Switch between the front and back camera before recording.
  The first time, a short note explains why the camera is needed, before the phone asks.
*/
type Phase = 'explain' | 'starting' | 'live' | 'recording' | 'review' | 'saving' | 'error'
type Facing = 'user' | 'environment'

export function VideoRecorder({ open, explained, onExplained, onSave, onClose }: {
  open: boolean
  explained: boolean
  onExplained: () => void
  onSave: (blob: Blob, mime: string, durationSec: number) => Promise<void>
  onClose: () => void
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-nopan
          role="dialog"
          aria-modal="true"
          aria-label="Record video"
          className="fixed inset-0 z-40 flex flex-col bg-[#07070b] text-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Inner explained={explained} onExplained={onExplained} onSave={onSave} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Inner({ explained, onExplained, onSave, onClose }: Omit<Parameters<typeof VideoRecorder>[0], 'open'>) {
  const blocker = recordingBlocker()
  const [phase, setPhase] = useState<Phase>(blocker ? 'error' : explained ? 'starting' : 'explain')
  const [error, setError] = useState(blocker ?? '')
  const [facing, setFacing] = useState<Facing>('user')
  const [secs, setSecs] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; mime: string; durationSec: number } | null>(null)
  const reviewUrl = useObjectUrl(result?.blob)

  const preview = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const rec = useRef<Recording | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)

  const openCamera = async (f: Facing) => {
    stopStream(stream.current)
    setPhase('starting')
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: f, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      onExplained()
      stream.current = s
      setFacing(f)
      setPhase('live')
    } catch (e) {
      setError(explainError(e, 'video'))
      setPhase('error')
    }
  }

  // Start the camera straight away if you've seen the note before.
  useEffect(() => {
    if (phase === 'starting' && !stream.current) void openCamera(facing)
    return () => {
      clearInterval(timer.current)
      rec.current?.cancel()
      stopStream(stream.current)
      stream.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Show the live camera in the preview.
  useEffect(() => {
    const v = preview.current
    if (v && stream.current && (phase === 'live' || phase === 'recording')) {
      if (v.srcObject !== stream.current) v.srcObject = stream.current
      void v.play().catch(() => {})
    }
  }, [phase])

  const startRec = () => {
    if (!stream.current) return
    const r = new Recording(stream.current, 'video')
    rec.current = r
    r.start()
    setSecs(0)
    timer.current = setInterval(() => setSecs(r.seconds), 250)
    setPhase('recording')
  }

  const stopRec = async () => {
    clearInterval(timer.current)
    const r = rec.current
    if (!r) return
    const out = await r.stop()
    rec.current = null
    setResult(out)
    setPhase('review')
  }

  const save = async () => {
    if (!result) return
    setPhase('saving')
    await onSave(result.blob, result.mime, result.durationSec)
    stopStream(stream.current)
    stream.current = null
    onClose()
  }

  const close = () => {
    clearInterval(timer.current)
    rec.current?.cancel()
    stopStream(stream.current)
    stream.current = null
    onClose()
  }

  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[max(env(safe-area-inset-bottom),16px)]">
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 py-2">
        <button onClick={close} aria-label="Close" className="flex size-11 items-center justify-center rounded-full text-white/80 hover:text-white"><IconClose /></button>
        {phase === 'recording' && (
          <p className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[15px] tabular-nums" aria-live="off">
            <motion.span className="block size-2.5 rounded-full bg-[#e5484d]" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
            {fmtDuration(secs)}
          </p>
        )}
        <span className="size-11" />
      </div>

      {/* Camera / playback area */}
      <div className="relative mx-3 flex flex-1 items-center justify-center overflow-hidden rounded-[24px] bg-black md:mx-auto md:w-full md:max-w-3xl">
        {(phase === 'live' || phase === 'recording') && (
          <video
            ref={preview}
            muted
            playsInline
            autoPlay
            className="h-full w-full object-cover"
            style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} // mirror the selfie view, like the Camera app
          />
        )}
        {(phase === 'review' || phase === 'saving') && reviewUrl && (
          <video src={reviewUrl} controls playsInline autoPlay className="h-full w-full object-contain" />
        )}
        {phase === 'explain' && (
          <div className="max-w-xs px-6 text-center">
            <p className="text-[19px] font-medium">Record a video answer</p>
            <p className="mt-2 text-[15px] text-white/70">Your phone will ask to use the camera and microphone. Videos stay on this device.</p>
            <button onClick={() => openCamera(facing)} className="mt-6 min-h-12 rounded-full bg-white px-6 text-[16px] font-medium text-[#07070b]">Turn on camera</button>
          </div>
        )}
        {phase === 'starting' && <p className="text-[15px] text-white/70">Starting camera…</p>}
        {phase === 'error' && (
          <div className="max-w-sm px-6 text-center">
            <p className="text-[16px]">{error}</p>
            {!blocker && <button onClick={() => openCamera(facing)} className="mt-5 min-h-12 rounded-full bg-white px-6 text-[16px] font-medium text-[#07070b]">Try again</button>}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex min-h-[112px] items-center justify-center gap-8 px-6 pt-4">
        {(phase === 'live' || phase === 'recording') && (
          <>
            <span className="size-12" />
            <button
              onClick={phase === 'live' ? startRec : stopRec}
              aria-label={phase === 'live' ? 'Start recording' : 'Stop recording'}
              className="flex size-[76px] items-center justify-center rounded-full border-[3px] border-white"
            >
              <motion.span
                className="block bg-[#e5484d]"
                animate={phase === 'recording' ? { width: 28, height: 28, borderRadius: 8 } : { width: 60, height: 60, borderRadius: 30 }}
                transition={{ duration: 0.2 }}
              />
            </button>
            <button
              onClick={() => openCamera(facing === 'user' ? 'environment' : 'user')}
              disabled={phase === 'recording'}
              aria-label="Switch camera"
              className="flex size-12 items-center justify-center rounded-full bg-white/10 disabled:opacity-30"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4z" /><path d="M9.5 13.5a2.5 2.5 0 0 0 4.6 1.3M14.5 12.5a2.5 2.5 0 0 0-4.6-1.3M14.5 10v2.5H12M9.5 16v-2.5H12" />
              </svg>
            </button>
          </>
        )}
        {(phase === 'review' || phase === 'saving') && (
          <div className="flex gap-3">
            <button onClick={() => { setResult(null); setPhase('live') }} className="min-h-12 rounded-full border border-white/30 px-6 text-[16px]">Retake</button>
            <button onClick={save} disabled={phase === 'saving'} className="min-h-12 rounded-full bg-white px-6 text-[16px] font-medium text-[#07070b] disabled:opacity-50">
              Use video{result ? ` (${fmtDuration(result.durationSec)})` : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
