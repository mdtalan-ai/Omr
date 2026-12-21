import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { QUESTIONS } from '../../config/questions'
import type { Slot } from '../../config/slots'
import { completeCheckin, saveAnswer, setStep as saveStep, startCheckin } from '../../db/checkins'
import { db, type Checkin, type MediaItem } from '../../db/db'
import { addMedia, ensureEntry } from '../../db/media'
import { updateSettings, useSettings } from '../../db/settings'
import { IconBack, IconVideo, IconVoice } from '../../components/Icons'
import { MediaCard } from '../../components/media/MediaCard'
import { VideoRecorder } from '../../components/media/VideoRecorder'
import { VoiceRecorder } from '../../components/media/VoiceRecorder'
import type { MediaKind } from '../../lib/media'

/*
  The three questions, one per screen.
  - Answers save automatically as you type (a check-in is created on the first keystroke).
  - Leave any time: it stays as a draft and resumes where you were.
  - Add voice or video recordings to any question, as many as you like.
  - Swipe left/right (outside the text box and recorders) or use the buttons.
*/
export function CheckinFlow({ day, slot, draft, onDone }: { day: string; slot: Slot; draft?: Checkin; onDone: () => void }) {
  const [step, setStep] = useState(() => Math.min(draft?.step ?? 0, QUESTIONS.length - 1))
  const [dir, setDir] = useState(1) // 1 = moving forward, -1 = back (for the slide animation)
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [savedNote, setSavedNote] = useState(false)

  // The check-in in the database. Created lazily so opening the app doesn't make empty drafts.
  const checkinRef = useRef<Promise<Checkin> | null>(draft ? Promise.resolve(draft) : null)
  const [checkinId, setCheckinId] = useState<string | null>(draft?.id ?? null)
  const ensureCheckin = () => {
    checkinRef.current ??= startCheckin(day, slot).then((c) => (setCheckinId(c.id), c))
    return checkinRef.current
  }

  // Recordings in this check-in, grouped by question.
  const settings = useSettings()
  const [recorder, setRecorder] = useState<MediaKind | null>(null)
  const mediaByQ = useLiveQuery(async () => {
    const out: Record<string, MediaItem[]> = {}
    if (!checkinId) return out
    const es = await db.entries.where('checkinId').equals(checkinId).toArray()
    const ms = await db.media.where('entryId').anyOf(es.map((e) => e.id)).sortBy('createdAt')
    for (const m of ms) {
      const qid = es.find((e) => e.id === m.entryId)!.questionId
      ;(out[qid] ??= []).push(m)
    }
    return out
  }, [checkinId]) ?? {}

  const saveRecording = (kind: MediaKind) => async (blob: Blob, mime: string, durationSec: number) => {
    await flush()
    const c = await ensureCheckin()
    const e = await ensureEntry(c, q)
    await addMedia(e.id, kind, blob, mime, durationSec)
    setSavedNote(true)
  }

  // Resuming a draft: load what you already wrote.
  useEffect(() => {
    if (!draft) return
    db.entries.where('checkinId').equals(draft.id).toArray().then((es) => {
      setTexts(Object.fromEntries(es.map((e) => [e.questionId, e.text])))
    })
    // only once, when the flow opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Autosave: wait for a short pause in typing, then save.
  const pending = useRef<Record<string, string>>({})
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const flush = async () => {
    clearTimeout(timer.current)
    const items = Object.entries(pending.current)
    pending.current = {}
    if (!items.length) return
    const c = await ensureCheckin()
    for (const [qid, text] of items) {
      const q = QUESTIONS.find((x) => x.id === qid)
      if (q) await saveAnswer(c, q, text)
    }
    setSavedNote(true)
  }
  useEffect(() => () => void flush(), []) // save anything left when you leave the screen

  const onType = (qid: string, value: string) => {
    setTexts((t) => ({ ...t, [qid]: value }))
    pending.current[qid] = value
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 400)
  }

  const go = async (delta: 1 | -1) => {
    if (recorder === 'voice') return // finish or cancel the recording first
    await flush()
    const next = step + delta
    if (next < 0) return
    if (next >= QUESTIONS.length) {
      const c = await ensureCheckin()
      await completeCheckin(c.id)
      onDone()
      return
    }
    setDir(delta)
    setStep(next)
    const c = await ensureCheckin()
    await saveStep(c.id, next)
  }

  // Swipe, but not when the gesture starts inside the text box (so you can select text).
  const panFromField = useRef(false)
  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (panFromField.current) return
    if (Math.abs(info.offset.x) < 70 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return
    void go(info.offset.x < 0 ? 1 : -1)
  }

  const q = QUESTIONS[step]
  const text = texts[q.id] ?? ''
  const last = step === QUESTIONS.length - 1
  const items = mediaByQ[q.id] ?? []
  const hasText = !!text.trim() || items.length > 0

  return (
    <motion.section
      aria-label="Check-in"
      onPanStart={(e) => (panFromField.current = !!(e.target as Element).closest?.('textarea, input, [data-nopan]'))}
      onPanEnd={onPanEnd}
      style={{ touchAction: 'pan-y' }}
    >
      <div className="relative overflow-hidden">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={q.id}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d * 36, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d * -36, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 lang="fa" dir="rtl" className="text-right text-[30px] font-semibold leading-[1.5]">
              {q.text}
            </h2>
            <AnswerField value={text} onChange={(v) => onType(q.id, v)} label={q.label} />

            {/* Recordings for this question */}
            {items.length > 0 && (
              <div className="mt-5 space-y-3">
                {items.map((m) => <MediaCard key={m.id} item={m} />)}
              </div>
            )}

            {recorder === 'voice' ? (
              <div className="mt-5">
                <VoiceRecorder
                  explained={settings.micExplained}
                  onExplained={() => !settings.micExplained && void updateSettings({ micExplained: true })}
                  onSave={saveRecording('voice')}
                  onClose={() => setRecorder(null)}
                />
              </div>
            ) : (
              <div className="mt-5 flex gap-2">
                <button onClick={() => setRecorder('voice')} className="flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-[15px] hover:border-ink">
                  <IconVoice size={19} /> Voice
                </button>
                <button onClick={() => setRecorder('video')} className="flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-[15px] hover:border-ink">
                  <IconVideo size={19} /> Video
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <VideoRecorder
        open={recorder === 'video'}
        explained={settings.camExplained}
        onExplained={() => !settings.camExplained && void updateSettings({ camExplained: true })}
        onSave={saveRecording('video')}
        onClose={() => setRecorder(null)}
      />

      <p className="mt-2 h-5 text-[13px] text-muted" aria-live="polite">
        {savedNote ? 'Saved. You can finish later.' : ''}
      </p>

      {/* Controls */}
      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center">
        <div>
          {step > 0 && (
            <button onClick={() => go(-1)} className="-ms-3 flex size-11 items-center justify-center rounded-full text-muted hover:text-ink" aria-label="Previous question">
              <IconBack />
            </button>
          )}
        </div>
        <Dots step={step} answered={QUESTIONS.map((x) => !!(texts[x.id] ?? '').trim() || !!mediaByQ[x.id]?.length)} />
        <div className="flex justify-end">
          <button
            onClick={() => go(1)}
            className={`min-h-12 rounded-full px-6 text-[16px] font-medium transition-colors ${
              hasText || last ? 'bg-ink text-ground' : 'border border-line text-ink'
            }`}
          >
            {last ? 'Finish' : hasText ? 'Next' : 'Skip'}
          </button>
        </div>
      </div>
    </motion.section>
  )
}

/* Multi-line text box that grows as you write. `dir="auto"` picks right-to-left for
   Persian and left-to-right for English from the first letter you type.
   It's a normal text box, so the iPhone keyboard's dictation mic works in it. */
function AnswerField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.max(el.scrollHeight, 132) + 'px'
  }, [value])
  return (
    <label className="mt-5 block">
      <span className="sr-only">{label}</span>
      <textarea
        ref={ref}
        dir="auto"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Write here, or tap the keyboard mic to speak"
        rows={4}
        className="block w-full resize-none border-0 border-b border-line bg-transparent pb-3 text-[18px] leading-[1.7] placeholder:text-muted/70 focus:border-ink focus:outline-none"
      />
    </label>
  )
}

/* Progress: the current question is a long accent bar; answered ones are filled, skipped or unread ones are pale. */
function Dots({ step, answered }: { step: number; answered: boolean[] }) {
  const total = answered.length
  return (
    <div className="flex items-center gap-1.5" aria-label={`Question ${step + 1} of ${total}`} role="img">
      {answered.map((done, i) => (
        <motion.span
          key={i}
          layout
          className={`block h-1.5 rounded-full ${i === step ? 'bg-accent' : done ? 'bg-ink' : 'bg-line'}`}
          animate={{ width: i === step ? 22 : 6 }}
          transition={{ duration: 0.25 }}
        />
      ))}
    </div>
  )
}
