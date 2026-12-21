import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, newId, type Entry, type ExportRecord, type MediaItem } from '../../db/db'
import { EmptyState } from '../../components/EmptyState'
import { IconExport } from '../../components/Icons'
import { TYPE_LABEL, buildExport, editedAfterExport, fmtShortDate, type BuiltExport, type ExportType } from '../../lib/exportFile'
import { canShareFiles, copyText, downloadText, shareText } from '../../lib/fileActions'
import { formatDayShort } from '../../lib/time'

/*
  Export for Claude.
  1. Choose what to export: Everything, Since last export, or a Custom range.
  2. Check the summary (how many answers, which dates, the file name).
  3. Share, Download or Copy. The first of these saves the export to your history,
     so "Since last export" next time starts from exactly this moment.
*/
export function ExportScreen() {
  const entries = useLiveQuery(() => db.entries.toArray())
  const mediaList = useLiveQuery(() => db.media.toArray())
  const exports = useLiveQuery(() => db.exports.orderBy('exportedAt').reverse().toArray())

  const [type, setType] = useState<ExportType>('everything')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [withUpdates, setWithUpdates] = useState(true)
  const [withSample, setWithSample] = useState(true)
  // After the first action the file is "frozen" so you can still share it after downloading.
  const [done, setDone] = useState<{ built: BuiltExport; record: ExportRecord } | null>(null)
  const [note, setNote] = useState('')

  const media = useMemo(() => {
    const m = new Map<string, MediaItem[]>()
    for (const x of mediaList ?? []) (m.get(x.entryId) ?? m.set(x.entryId, []).get(x.entryId)!).push(x)
    for (const list of m.values()) list.sort((a, b) => a.createdAt - b.createdAt)
    return m
  }, [mediaList])

  const last = exports?.[0]
  const hasSample = !!entries?.some((e) => e.isSample)
  // "Since last export" only exists once you've exported.
  useEffect(() => { if (type === 'since-last' && exports && !last) setType('everything') }, [type, exports, last])

  const edited = useMemo(() => editedAfterExport(entries ?? [], exports ?? []), [entries, exports])

  // What would go into the file right now.
  const selection = useMemo(() => {
    const pool = (entries ?? []).filter((e) => withSample || !e.isSample)
    let chosen: Entry[] = pool
    let updates: Entry[] = []
    if (type === 'since-last' && last) {
      chosen = pool.filter((e) => e.createdAt > last.exportedAt)
      const pending = pool.filter((e) => e.createdAt <= last.exportedAt && edited.has(e.id))
      updates = withUpdates ? pending : []
      return { chosen, updates, pendingUpdates: pending.length }
    }
    if (type === 'custom') chosen = pool.filter((e) => (!from || e.day >= from) && (!to || e.day <= to))
    return { chosen, updates, pendingUpdates: 0 }
  }, [entries, type, last, from, to, withUpdates, withSample, edited])

  const preview = useMemo(
    () => buildExport({ entries: selection.chosen, updates: selection.updates, media, type, sinceMs: last?.exportedAt, exportedAt: Date.now() }),
    [selection, media, type, last],
  )

  // Changing any choice starts a fresh export.
  useEffect(() => { setDone(null); setNote('') }, [type, from, to, withUpdates, withSample])

  if (!entries || !exports) return null

  /** The first action of an export saves it to history. Later actions reuse the same file. */
  const finalize = async (): Promise<BuiltExport | null> => {
    if (done) return done.built
    const exportedAt = Date.now()
    const built = buildExport({ entries: selection.chosen, updates: selection.updates, media, type, sinceMs: last?.exportedAt, exportedAt })
    if (!built) return null
    const record: ExportRecord = {
      id: newId(), exportedAt, type, rangeStart: built.first, rangeEnd: built.last,
      entryCount: built.count, updateCount: selection.updates.length, fileName: built.fileName,
      entryIds: [...selection.chosen, ...selection.updates].map((e) => e.id),
    }
    await db.exports.add(record)
    setDone({ built, record })
    return built
  }

  const act = async (kind: 'share' | 'download' | 'copy') => {
    const b = done?.built ?? preview
    if (!b) return
    try {
      if (kind === 'share') {
        // Share needs the tap's "permission", so open the sheet first, then save the record.
        const r = await shareText(b.fileName, b.text)
        if (r === 'unsupported') { setNote('Sharing isn\'t available here. Use Download or Copy instead.'); return }
        if (r === 'cancelled') return
        await finalize()
        setNote('Shared. Saved to your export history.')
      } else if (kind === 'download') {
        const f = await finalize()
        if (f) downloadText(f.fileName, f.text)
        setNote('Downloaded. Saved to your export history.')
      } else {
        const f = await finalize()
        if (f && (await copyText(f.text))) setNote('Copied. Paste it into a Claude chat. Saved to your export history.')
        else setNote('Copying didn\'t work here. Use Download instead.')
      }
    } catch {
      setNote('That didn\'t work. Try Download instead.')
    }
  }

  if (!entries.length) {
    return (
      <Page>
        <EmptyState line="Once you've answered a few check-ins, you can export them here for Claude." />
      </Page>
    )
  }

  const shown = done?.built ?? preview
  const options: { id: ExportType; title: string; detail: string }[] = [
    { id: 'everything', title: 'Everything', detail: 'All entries, from the first to the newest' },
    ...(last ? [{ id: 'since-last' as const, title: `Since last export (${fmtShortDate(last.exportedAt)})`, detail: `Entries added after ${new Date(last.exportedAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })} on that day` }] : []),
    { id: 'custom', title: 'Custom range', detail: 'Pick a start and end date' },
  ]

  return (
    <Page>
      <p className="mt-3 max-w-xl text-[16px] text-muted">
        Make a file of your entries to upload to a Claude chat. Only your text and recording summaries go in the file; recordings stay on this device.
      </p>

      {/* 1. What to export */}
      <section className="mt-8">
        <h2 className="text-[19px] font-semibold">What to export</h2>
        <div role="radiogroup" aria-label="What to export" className="mt-3 overflow-hidden rounded-[22px] border border-line">
          {options.map((o, i) => (
            <button
              key={o.id}
              role="radio"
              aria-checked={type === o.id}
              onClick={() => setType(o.id)}
              className={`flex w-full items-center gap-3 px-4 py-3.5 text-start ${i ? 'border-t border-line' : ''} ${type === o.id ? 'bg-surface' : 'hover:bg-ink/[0.03]'}`}
            >
              <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${type === o.id ? 'border-ink' : 'border-line'}`}>
                {type === o.id && <span className="block size-2.5 rounded-full bg-ink" />}
              </span>
              <span>
                <span className="block text-[17px]">{o.title}</span>
                <span className="block text-[14px] text-muted">{o.detail}</span>
              </span>
            </button>
          ))}
        </div>

        {type === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[13px] text-muted">From</span>
              <input id="exp-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-[16px]" />
            </label>
            <label className="block">
              <span className="text-[13px] text-muted">To</span>
              <input id="exp-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-[16px]" />
            </label>
          </div>
        )}

        <div className="mt-3 space-y-1">
          {type === 'since-last' && selection.pendingUpdates > 0 && (
            <Check id="exp-updates" checked={withUpdates} onChange={setWithUpdates}>
              Include {selection.pendingUpdates} {selection.pendingUpdates === 1 ? 'answer' : 'answers'} edited after an earlier export, labelled as updates
            </Check>
          )}
          {hasSample && (
            <Check id="exp-sample" checked={withSample} onChange={setWithSample}>
              Include sample entries (turn these off in Settings before your real exports)
            </Check>
          )}
        </div>
      </section>

      {/* 2. Summary */}
      <section className="mt-8 rounded-[24px] bg-surface p-5" aria-live="polite">
        {shown ? (
          <>
            <p className="text-[40px] font-semibold leading-none tracking-[-0.02em]">
              {shown.count}
              <span className="ms-2 text-[17px] font-normal text-muted">{shown.count === 1 ? 'answer' : 'answers'}{selection.updates.length ? `, plus ${selection.updates.length} updated` : ''}</span>
            </p>
            <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="text-muted">Dates</dt>
              <dd>{shown.first === shown.last ? formatDayShort(shown.first) : `${formatDayShort(shown.first)} to ${formatDayShort(shown.last)}`}</dd>
              <dt className="text-muted">Days</dt>
              <dd>{shown.days}</dd>
              <dt className="text-muted">Check-ins</dt>
              <dd>{shown.checkins}</dd>
              <dt className="text-muted">File</dt>
              <dd className="break-all">{shown.fileName}</dd>
            </dl>
          </>
        ) : (
          <p className="text-[17px]">{type === 'since-last' ? 'Nothing new since your last export.' : 'No entries in these dates.'}</p>
        )}
      </section>

      {/* 3. Actions */}
      {shown && (
        <section className="mt-5">
          <div className="flex flex-wrap gap-3">
            {canShareFiles() && (
              <button onClick={() => act('share')} className="flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-[16px] font-medium text-ground">
                <IconExport size={19} /> Share
              </button>
            )}
            <button onClick={() => act('download')} className={`min-h-12 rounded-full px-6 text-[16px] font-medium ${canShareFiles() ? 'border border-line' : 'bg-ink text-ground'}`}>Download file</button>
            <button onClick={() => act('copy')} className="min-h-12 rounded-full border border-line px-6 text-[16px]">Copy text</button>
          </div>
          <AnimatePresence>
            {note && (
              <motion.p key={note} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 text-[15px]" role="status">
                {note}
              </motion.p>
            )}
          </AnimatePresence>

          <details className="mt-6 rounded-[20px] border border-line">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[15px]">Preview the file</summary>
            <pre dir="auto" className="max-h-[50vh] overflow-auto whitespace-pre-wrap border-t border-line px-4 py-3 font-sans text-[14px] leading-[1.7]">{shown.text}</pre>
          </details>
        </section>
      )}

      {/* History */}
      <section className="mt-12">
        <h2 className="text-[19px] font-semibold">Export history</h2>
        {!exports.length ? (
          <p className="mt-2 text-[15px] text-muted">Your exports will be listed here.</p>
        ) : (
          <ul className="mt-3 border-t border-line">
            {exports.map((x) => (
              <HistoryRow key={x.id} x={x} entries={entries} media={media} />
            ))}
          </ul>
        )}
      </section>
    </Page>
  )
}

/* One past export, with a button to download that same set of answers again (latest versions). */
function HistoryRow({ x, entries, media }: { x: ExportRecord; entries: Entry[]; media: Map<string, MediaItem[]> }) {
  const again = () => {
    const ids = new Set(x.entryIds ?? [])
    const list = ids.size ? entries.filter((e) => ids.has(e.id)) : entries.filter((e) => e.day >= x.rangeStart && e.day <= x.rangeEnd)
    const b = buildExport({ entries: list, updates: [], media, type: x.type, exportedAt: Date.now() })
    if (b) downloadText(x.fileName, b.text)
  }
  const when = new Date(x.exportedAt)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[16px]">
          {fmtShortDate(x.exportedAt)}, {when.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}
          <span className="ms-2 text-[14px] text-muted">{TYPE_LABEL[x.type]}</span>
        </p>
        <p className="text-[14px] text-muted">
          {x.entryCount} {x.entryCount === 1 ? 'answer' : 'answers'}{x.updateCount ? ` + ${x.updateCount} updated` : ''}, {x.rangeStart === x.rangeEnd ? formatDayShort(x.rangeStart) : `${formatDayShort(x.rangeStart)} to ${formatDayShort(x.rangeEnd)}`}
        </p>
        <p className="break-all text-[13px] text-muted">{x.fileName}</p>
      </div>
      <button onClick={again} className="min-h-11 rounded-full border border-line px-4 text-[15px] hover:border-ink">Download again</button>
    </li>
  )
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 pb-16 pt-[max(env(safe-area-inset-top),24px)] md:px-8 md:pt-12">
      <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.02em]">Export</h1>
      {children}
    </div>
  )
}

function Check({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-[15px]">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]" />
      <span>{children}</span>
    </label>
  )
}
