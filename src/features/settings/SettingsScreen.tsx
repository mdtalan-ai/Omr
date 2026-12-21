import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { PinPad } from '../../components/PinPad'
import { Sheet } from '../../components/Sheet'
import { SlotGlyph } from '../../components/SlotSky'
import { SLOTS, SLOT_INFO, type Slot } from '../../config/slots'
import { db } from '../../db/db'
import { setSampleData } from '../../db/sample'
import { updateSettings, useSettings } from '../../db/settings'
import { makeBackup, restoreBackup } from '../../lib/backup'
import { remindersIcs } from '../../lib/calendar'
import { canShareFiles, downloadBlob, shareBlob } from '../../lib/fileActions'
import { checkPasscode, clearPasscode, passcodeAvailable, setPasscode } from '../../lib/passcode'
import { fmtBytes, oldVideos, removeOldVideos, storageInfo } from '../../lib/storage'
import { hhmmToMin, minToHHMM } from '../../lib/time'
import { backupDue } from './backupDue'

/* Settings: times of day, reminders, backup and restore, storage, passcode, sample entries. */
export function SettingsScreen() {
  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-[max(env(safe-area-inset-top),24px)] md:px-8 md:pt-12">
      <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.02em]">Settings</h1>
      <InstallSection />
      <TimesSection />
      <RemindersSection />
      <BackupSection />
      <StorageSection />
      <PasscodeSection />
      <SampleSection />
      <p className="mt-14 text-center text-[13px] text-muted">
        Everything stays on this device. Omr has no account and sends nothing anywhere.
      </p>
    </div>
  )
}

/* ---------- Install (hidden once Omr runs as an installed app) ---------- */
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
function InstallSection() {
  if (installed()) return null
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))
  return (
    <section className="mt-8 rounded-[24px] bg-surface p-5">
      <h2 className="text-[19px] font-semibold">Install Omr</h2>
      {ios ? (
        <ol className="mt-2 list-decimal space-y-1 ps-5 text-[15px]">
          <li>Tap the Share button in Safari.</li>
          <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
          <li>From now on, open Omr from its icon. It works offline.</li>
        </ol>
      ) : (
        <p className="mt-2 text-[15px]">In Chrome or Edge, use the install icon in the address bar. In Safari on a Mac, choose File, then Add to Dock.</p>
      )}
      <p className="mt-3 text-[13px] text-muted">The installed app keeps its own entries, separate from this browser tab. If you've already written here, make a backup below and restore it in the installed app.</p>
    </section>
  )
}

/* ---------- Times of day ---------- */
function TimesSection() {
  const s = useSettings()
  const [error, setError] = useState('')
  const setTime = (field: 'dayStartMin' | 'middayStartMin' | 'nightStartMin', value: string) => {
    if (!value) return
    const next = { ...s, [field]: hhmmToMin(value) }
    if (!(next.dayStartMin < next.middayStartMin && next.middayStartMin < next.nightStartMin)) {
      setError('Morning must start before midday, and midday before night.')
      return
    }
    setError('')
    void updateSettings({ [field]: next[field] })
  }
  const rows = [
    { field: 'dayStartMin' as const, slot: 'morning' as const, label: 'Morning starts', hint: 'Earlier than this still counts as last night.' },
    { field: 'middayStartMin' as const, slot: 'midday' as const, label: 'Midday starts' },
    { field: 'nightStartMin' as const, slot: 'night' as const, label: 'Night starts' },
  ]
  return (
    <Section title="Times of day">
      <ul className="border-t border-line">
        {rows.map((r) => (
          <li key={r.field} className="flex items-center gap-3 border-b border-line py-3">
            <SlotGlyph slot={r.slot} />
            <label htmlFor={r.field} className="flex-1">
              <span className="block text-[17px]">{r.label}</span>
              {r.hint && <span className="block text-[13px] text-muted">{r.hint}</span>}
            </label>
            <TimeInput id={r.field} value={s[r.field]} onChange={(v) => setTime(r.field, v)} />
          </li>
        ))}
      </ul>
      {error && <p className="mt-3 text-[15px] text-accent">{error}</p>}
    </Section>
  )
}

/* ---------- Reminders ---------- */
function RemindersSection() {
  const s = useSettings()
  const [note, setNote] = useState('')
  const setRem = (slot: Slot, patch: Partial<{ on: boolean; min: number }>) => {
    setNote('')
    void updateSettings({ reminders: { ...s.reminders, [slot]: { ...s.reminders[slot], ...patch } } })
  }
  const on = SLOTS.filter((x) => s.reminders[x].on)

  const addToCalendar = async () => {
    const { name, text } = remindersIcs(on.map((slot) => ({ slot, min: s.reminders[slot].min })), location.origin + location.pathname)
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
    // On iPhone, opening the file shows "Add All" to put the events in Calendar.
    try {
      const r = canShareFiles() ? await shareBlob(name, blob, 'text/calendar') : 'unsupported'
      if (r === 'unsupported') downloadBlob(name, blob)
      if (r !== 'cancelled') setNote('Open the file and choose "Add All". Your Calendar will remind you every day.')
    } catch {
      downloadBlob(name, blob)
    }
  }

  return (
    <Section title="Reminders" lead="Omr puts daily reminders in your phone's Calendar, so they work even when the app is closed.">
      <ul className="border-t border-line">
        {SLOTS.map((slot) => (
          <li key={slot} className="flex items-center gap-3 border-b border-line py-3">
            <SlotGlyph slot={slot} />
            <span className="flex-1 text-[17px]">{SLOT_INFO[slot].label}</span>
            <TimeInput id={`rem-${slot}`} label={`${SLOT_INFO[slot].label} reminder time`} value={s.reminders[slot].min} disabled={!s.reminders[slot].on} onChange={(v) => v && setRem(slot, { min: hhmmToMin(v) })} />
            <Switch label={`${SLOT_INFO[slot].label} reminder`} on={s.reminders[slot].on} onChange={(v) => setRem(slot, { on: v })} />
          </li>
        ))}
      </ul>
      <button disabled={!on.length} onClick={addToCalendar} className="mt-4 min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground disabled:opacity-40">
        Add reminders to Calendar
      </button>
      {note && <p className="mt-3 text-[15px]" role="status">{note}</p>}
      <p className="mt-3 text-[13px] text-muted">
        Changed a time? Delete the old "Omr" events in Calendar, then add them again. Missed check-ins are marked with a dot on the Now screen.
      </p>
    </Section>
  )
}

/* ---------- Backup ---------- */
function BackupSection() {
  const s = useSettings()
  const realCount = useLiveQuery(() => db.entries.filter((e) => !e.isSample).count(), [], 0)
  const firstReal = useLiveQuery(() => db.entries.orderBy('createdAt').filter((e) => !e.isSample).first(), [])
  const [step, setStep] = useState('')
  const [note, setNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const due = backupDue(s.lastBackupAt, firstReal?.createdAt)

  const backup = async () => {
    setNote('')
    try {
      const b = await makeBackup(setStep)
      setStep('')
      const r = canShareFiles() ? await shareBlob(b.name, b.blob, 'application/zip') : 'unsupported'
      if (r === 'unsupported') downloadBlob(b.name, b.blob)
      setNote(r === 'cancelled' ? 'Backup made, but not saved. Try again and choose "Save to Files".' : `Backup ready: ${b.counts.entries} answers and ${b.counts.media} recordings. Keep it somewhere safe, like iCloud Drive.`)
    } catch {
      setStep('')
      setNote('The backup didn\'t work. Try again, or free some space first.')
    }
  }

  const restore = async (file?: File) => {
    if (!file) return
    setNote('')
    try {
      const r = await restoreBackup(file, setStep)
      setStep('')
      const added = r.entriesAdded + r.mediaAdded + r.entriesUpdated
      setNote(added
        ? `Restored ${r.entriesAdded} answers${r.entriesUpdated ? `, updated ${r.entriesUpdated}` : ''} and ${r.mediaAdded} recordings. Items already here were skipped.`
        : 'Everything in this backup is already on this device. Nothing was added.')
    } catch (e) {
      setStep('')
      setNote((e as Error).message || 'This backup couldn\'t be read.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <Section title="Backup" lead="One file with all your answers, recordings and export history. If you lose or change your phone, restore it here.">
      {due && realCount > 0 && (
        <p className="mb-3 rounded-2xl bg-surface px-4 py-3 text-[15px] text-accent">
          {s.lastBackupAt ? 'It\'s been more than 14 days since your last backup.' : 'You haven\'t made a backup yet.'}
        </p>
      )}
      <p className="text-[15px] text-muted">Last backup: {s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : 'never'}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button onClick={backup} disabled={!!step} className="min-h-12 rounded-full bg-ink px-6 text-[16px] font-medium text-ground disabled:opacity-40">Make a backup</button>
        <button onClick={() => fileRef.current?.click()} disabled={!!step} className="min-h-12 rounded-full border border-line px-6 text-[16px] disabled:opacity-40">Restore from backup</button>
        <input ref={fileRef} type="file" accept=".zip,application/zip" className="hidden" aria-label="Backup file" onChange={(e) => restore(e.target.files?.[0])} />
      </div>
      {(step || note) && <p className="mt-3 text-[15px]" role="status">{step || note}</p>}
      <p className="mt-3 text-[13px] text-muted">Restoring adds what's missing and never makes duplicates. Your passcode isn't in the backup.</p>
    </Section>
  )
}

/* ---------- Storage ---------- */
const AGE_CHOICES = [30, 90, 180]
function StorageSection() {
  const mediaCount = useLiveQuery(() => db.media.count(), [], 0)
  const [days, setDays] = useState(90)
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState('')
  // Recompute when recordings change.
  const info = useLiveQuery(() => storageInfo(), [mediaCount, note])
  const old = useLiveQuery(() => oldVideos(days), [days, mediaCount, note], [])
  const oldBytes = old.reduce((n, m) => n + (m.blob?.size ?? 0), 0)

  return (
    <Section title="Storage">
      {info && (
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-2 border-y border-line py-3 text-[16px]">
          <dt>Voice recordings <span className="text-muted">({info.voiceCount})</span></dt>
          <dd className="text-end tabular-nums">{fmtBytes(info.voiceBytes)}</dd>
          <dt>Videos <span className="text-muted">({info.videoCount})</span></dt>
          <dd className="text-end tabular-nums">{fmtBytes(info.videoBytes)}</dd>
          {info.usage != null && (
            <>
              <dt className="text-muted">All of Omr on this device</dt>
              <dd className="text-end tabular-nums text-muted">{fmtBytes(info.usage)}</dd>
            </>
          )}
        </dl>
      )}
      <div className="mt-5">
        <label htmlFor="old-days" className="text-[17px]">Remove video files older than</label>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <select id="old-days" value={days} onChange={(e) => { setDays(Number(e.target.value)); setConfirm(false); setNote('') }} className="min-h-11 rounded-xl border border-line bg-surface px-3 text-[16px]">
            {AGE_CHOICES.map((d) => <option key={d} value={d}>{d} days</option>)}
          </select>
          {!confirm ? (
            <button disabled={!old.length} onClick={() => setConfirm(true)} className="min-h-11 rounded-full border border-line px-5 text-[15px] disabled:opacity-40">
              {old.length ? `Remove ${old.length} ${old.length === 1 ? 'video' : 'videos'} (${fmtBytes(oldBytes)})` : 'No videos that old'}
            </button>
          ) : (
            <span className="flex flex-wrap gap-2">
              <button onClick={async () => { const n = await removeOldVideos(days); setConfirm(false); setNote(`Freed ${fmtBytes(n)}. The summaries are kept.`) }} className="min-h-11 rounded-full bg-ink px-5 text-[15px] font-medium text-ground">
                Remove for good
              </button>
              <button onClick={() => setConfirm(false)} className="min-h-11 rounded-full border border-line px-5 text-[15px]">Keep them</button>
            </span>
          )}
        </div>
        <p className="mt-2 text-[13px] text-muted">
          {confirm ? 'The video files can\'t be brought back, unless they\'re in a backup. ' : ''}Each video's summary, length and date stay, so your exports for Claude are unchanged.
        </p>
        {note && <p className="mt-2 text-[15px]" role="status">{note}</p>}
      </div>
    </Section>
  )
}

/* ---------- Passcode ---------- */
type PassStep = null | 'new' | 'confirm' | 'change-old' | 'remove'
function PasscodeSection() {
  const s = useSettings()
  const has = !!s.passHash
  const [step, setStep] = useState<PassStep>(null)
  const [first, setFirst] = useState('')
  const [hint, setHint] = useState('')
  const [note, setNote] = useState('')
  const open = (st: PassStep) => { setStep(st); setHint(''); setNote('') }

  const onCode = async (code: string) => {
    if (step === 'new') { setFirst(code); setStep('confirm'); setHint(''); return true }
    if (step === 'confirm') {
      if (code !== first) { setStep('new'); setHint('They didn\'t match. Start again.'); return false }
      await setPasscode(code); setStep(null); setNote('Passcode on. Omr will ask for it when you open the app.'); return true
    }
    const ok = await checkPasscode(code)
    if (!ok) { setHint('Wrong passcode.'); return false }
    if (step === 'remove') { await clearPasscode(); setStep(null); setNote('Passcode off.'); return true }
    setStep('new'); setHint('') // change: old code was right, now pick a new one
    return true
  }

  const titles: Record<Exclude<PassStep, null>, string> = {
    new: 'Choose a 4-digit passcode',
    confirm: 'Enter it again',
    'change-old': 'Enter your current passcode',
    remove: 'Enter your passcode to turn it off',
  }

  return (
    <Section title="Passcode" lead="Ask for a 4-digit code when Omr opens. It's stored only as a scrambled hash on this device.">
      {!passcodeAvailable() ? (
        <p className="text-[15px] text-muted">Passcodes need a secure (https) connection. They'll work once Omr is installed from its web address.</p>
      ) : (
        <div className="flex flex-wrap gap-3">
          {!has ? (
            <button onClick={() => open('new')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Turn on passcode</button>
          ) : (
            <>
              <button onClick={() => open('change-old')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Change passcode</button>
              <button onClick={() => open('remove')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Turn off passcode</button>
            </>
          )}
        </div>
      )}
      {note && <p className="mt-3 text-[15px]" role="status">{note}</p>}
      <p className="mt-3 text-[13px] text-muted">There's no way to reset a forgotten passcode, so keep a backup.</p>
      <Sheet open={!!step} onClose={() => setStep(null)} label="Passcode">
        <div className="py-6">{step && <PinPad key={step} title={titles[step]} hint={hint} onDone={onCode} />}</div>
      </Sheet>
    </Section>
  )
}

/* ---------- Sample entries ---------- */
function SampleSection() {
  const s = useSettings()
  const [busy, setBusy] = useState(false)
  return (
    <Section title="Sample entries">
      <div className="flex items-center gap-4 border-y border-line py-3">
        <p className="flex-1 text-[15px] text-muted">
          Example answers in Persian and English across the last week, so you can see how Omr looks. Turning them off never touches your own entries.
        </p>
        <Switch label="Show sample entries" on={s.sampleData} disabled={busy} onChange={async (v) => { setBusy(true); await setSampleData(v); setBusy(false) }} />
      </div>
    </Section>
  )
}

/* ---------- Small parts ---------- */
function Section({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-[19px] font-semibold">{title}</h2>
      {lead && <p className="mt-1 max-w-xl text-[15px] text-muted">{lead}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function TimeInput({ id, label, value, disabled, onChange }: { id: string; label?: string; value: number; disabled?: boolean; onChange: (v: string) => void }) {
  return (
    <input id={id} aria-label={label} type="time" value={minToHHMM(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}
      className="min-h-11 rounded-xl border border-line bg-surface px-3 text-[16px] disabled:opacity-40" />
  )
}

function Switch({ label, on, disabled, onChange }: { label: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${on ? 'bg-ink' : 'bg-line'}`}>
      <span className={`absolute top-1 size-6 rounded-full bg-ground shadow-sm transition-all ${on ? 'left-[24px]' : 'left-1'}`} />
    </button>
  )
}
