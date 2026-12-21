/*
  Recording helpers shared by the voice and video recorders.

  File formats: iPhone Safari records MP4 (AAC sound, H.264 video); Chrome
  records WebM (Opus). We ask for MP4 with AAC first, so iPhone always uses it,
  then fall back to WebM. The format actually used is saved with each recording.
*/
export type MediaKind = 'voice' | 'video'

const CANDIDATES: Record<MediaKind, string[]> = {
  voice: ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'],
  video: [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ],
}

/** The best recording format this browser supports ('' lets the browser choose). */
export function pickMime(kind: MediaKind): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return ''
  return CANDIDATES[kind].find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
}

/** Why recording can't work here, or null if it can. */
export function recordingBlocker(): string | null {
  if (!window.isSecureContext) return 'Recording needs a secure (https) address. On your iPhone, open Omr with npm run phone, or use the installed app.'
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return 'This browser can\'t record. Try Safari on iPhone, or Chrome on a computer.'
  return null
}

/** Turn a permission or device error into a plain sentence. */
export function explainError(err: unknown, kind: MediaKind): string {
  const name = (err as { name?: string })?.name
  const device = kind === 'voice' ? 'microphone' : 'camera'
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return `Access to the ${device} is turned off. On iPhone: Settings → Apps → Safari → ${kind === 'voice' ? 'Microphone' : 'Camera'} → Allow. Then try again.`
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return `No ${device} was found on this device.`
  if (name === 'NotReadableError') return `The ${device} is being used by another app. Close it and try again.`
  return `The ${device} couldn't start. Try again.`
}

/** 84 → "1:24" */
export function fmtDuration(sec: number) {
  const s = Math.max(0, Math.round(sec || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Stop a camera/microphone stream so the recording light turns off. */
export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => t.stop())
}

/*
  A small wrapper around MediaRecorder that also keeps track of the duration
  (pauses don't count), because some browsers save files without a duration.
*/
export class Recording {
  private rec: MediaRecorder
  private chunks: Blob[] = []
  private acc = 0 // ms recorded before the current run
  private since = 0 // when the current run started, 0 if paused
  readonly mime: string

  constructor(stream: MediaStream, kind: MediaKind) {
    const mime = pickMime(kind)
    const opts: MediaRecorderOptions = mime ? { mimeType: mime } : {}
    if (kind === 'voice') opts.audioBitsPerSecond = 96_000
    else opts.videoBitsPerSecond = 2_500_000 // keeps a minute of video around 20 MB
    this.rec = new MediaRecorder(stream, opts)
    this.mime = this.rec.mimeType || mime
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data)
  }

  start() {
    this.rec.start(1000) // save a piece every second, safer if the phone interrupts
    this.since = performance.now()
  }
  pause() {
    if (this.rec.state !== 'recording') return
    this.rec.pause()
    this.acc += performance.now() - this.since
    this.since = 0
  }
  resume() {
    if (this.rec.state !== 'paused') return
    this.rec.resume()
    this.since = performance.now()
  }
  get seconds() {
    return (this.acc + (this.since ? performance.now() - this.since : 0)) / 1000
  }
  get state() {
    return this.rec.state
  }
  /** Finish and get the file. */
  stop(): Promise<{ blob: Blob; mime: string; durationSec: number }> {
    const durationSec = this.seconds
    return new Promise((resolve) => {
      this.rec.onstop = () => {
        const type = this.mime || this.chunks[0]?.type || ''
        resolve({ blob: new Blob(this.chunks, { type }), mime: type, durationSec })
      }
      if (this.rec.state === 'inactive') this.rec.onstop?.(new Event('stop'))
      else this.rec.stop()
    })
  }
  cancel() {
    this.rec.ondataavailable = null
    this.rec.onstop = null
    if (this.rec.state !== 'inactive') this.rec.stop()
  }
}
