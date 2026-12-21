import { strFromU8, strToU8, unzip, zip, type AsyncZippable } from 'fflate'
import { db, type Checkin, type Entry, type ExportRecord, type MediaItem } from '../db/db'
import { loadSettings, updateSettings, type Settings } from '../db/settings'
import { localDate } from './time'

/*
  Full backup: one .zip with everything (entries, check-ins, recordings, export history, settings).
  Restore merges a backup into this device without duplicates: each item has a
  unique id, so items already here are skipped (or updated if the backup has a newer edit).

  Inside the zip:
    omr-backup.json        → check-ins, entries, export history, settings, recording details
    media/<id>.<ext>       → the recording files themselves
*/

const FORMAT = 'omr-backup'
const VERSION = 1

type MediaMeta = Omit<MediaItem, 'blob'> & { file?: string }
interface BackupJson {
  format: typeof FORMAT
  version: number
  createdAt: number
  checkins: Checkin[]
  entries: Entry[]
  exports: ExportRecord[]
  media: MediaMeta[]
  settings: Partial<Settings>
}

const extFor = (mime: string) => (mime.includes('mp4') ? 'mp4' : mime.includes('webm') ? 'webm' : mime.includes('ogg') ? 'ogg' : 'bin')

function zipAsync(files: AsyncZippable): Promise<Uint8Array> {
  return new Promise((res, rej) => zip(files, (err, out) => (err ? rej(err) : res(out))))
}
function unzipAsync(data: Uint8Array): Promise<Record<string, Uint8Array>> {
  return new Promise((res, rej) => unzip(data, (err, out) => (err ? rej(err) : res(out))))
}

/** Make the backup file. `onStep` reports progress for the screen. */
export async function makeBackup(onStep?: (msg: string) => void): Promise<{ name: string; blob: Blob; counts: { entries: number; media: number } }> {
  onStep?.('Reading your entries…')
  const [checkins, entries, exports, media, settings] = await Promise.all([
    db.checkins.toArray(), db.entries.toArray(), db.exports.toArray(), db.media.toArray(), loadSettings(),
  ])
  // The passcode is not backed up, so a restore on a new phone can't lock you out.
  const { passHash: _h, passSalt: _s, ...safeSettings } = settings
  void _h; void _s

  const files: AsyncZippable = {}
  const metas: MediaMeta[] = []
  let i = 0
  for (const m of media) {
    i++
    onStep?.(`Packing recording ${i} of ${media.length}…`)
    const { blob, ...meta } = m
    if (blob) {
      const file = `media/${m.id}.${extFor(m.mimeType)}`
      files[file] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }] // already compressed
      metas.push({ ...meta, file })
    } else metas.push(meta)
  }
  const json: BackupJson = { format: FORMAT, version: VERSION, createdAt: Date.now(), checkins, entries, exports, media: metas, settings: safeSettings }
  files['omr-backup.json'] = [strToU8(JSON.stringify(json)), { level: 6 }]

  onStep?.('Making the file…')
  const data = await zipAsync(files)
  await updateSettings({ lastBackupAt: Date.now() })
  return { name: `Omr_backup_${localDate(new Date())}.zip`, blob: new Blob([data as BlobPart], { type: 'application/zip' }), counts: { entries: entries.length, media: media.length } }
}

export interface RestoreResult {
  entriesAdded: number
  entriesUpdated: number
  mediaAdded: number
  checkinsAdded: number
  exportsAdded: number
  skipped: number
}

/** Read a backup file and merge it into this device. */
export async function restoreBackup(file: File, onStep?: (msg: string) => void): Promise<RestoreResult> {
  onStep?.('Opening the backup…')
  let parts: Record<string, Uint8Array>
  try {
    parts = await unzipAsync(new Uint8Array(await file.arrayBuffer()))
  } catch {
    throw new Error('This file isn\'t an Omr backup (.zip).')
  }
  const raw = parts['omr-backup.json']
  if (!raw) throw new Error('This .zip doesn\'t contain an Omr backup.')
  const json = JSON.parse(strFromU8(raw)) as BackupJson
  if (json.format !== FORMAT) throw new Error('This file isn\'t an Omr backup.')
  if (json.version > VERSION) throw new Error('This backup was made by a newer version of Omr. Update the app first.')

  const r: RestoreResult = { entriesAdded: 0, entriesUpdated: 0, mediaAdded: 0, checkinsAdded: 0, exportsAdded: 0, skipped: 0 }
  onStep?.('Adding your entries…')

  await db.transaction('rw', [db.checkins, db.entries, db.exports, db.media], async () => {
    for (const c of json.checkins ?? []) {
      const have = await db.checkins.get(c.id)
      if (!have) { await db.checkins.add(c); r.checkinsAdded++ }
      else if (have.status === 'partial' && c.status === 'done') await db.checkins.put(c)
      else r.skipped++
    }
    for (const e of json.entries ?? []) {
      const have = await db.entries.get(e.id)
      if (!have) { await db.entries.add(e); r.entriesAdded++ }
      else if (e.updatedAt > have.updatedAt) { await db.entries.put(e); r.entriesUpdated++ }
      else r.skipped++
    }
    for (const x of json.exports ?? []) {
      if (await db.exports.get(x.id)) r.skipped++
      else { await db.exports.add(x); r.exportsAdded++ }
    }
    for (const m of json.media ?? []) {
      const { file: name, ...meta } = m
      const have = await db.media.get(m.id)
      const bytes = name ? parts[name] : undefined
      const blob = bytes ? new Blob([bytes as BlobPart], { type: m.mimeType }) : undefined
      if (!have) { await db.media.add({ ...meta, blob }); r.mediaAdded++ }
      else if (!have.blob && blob) await db.media.update(m.id, { blob }) // bring back a removed video
      else r.skipped++
    }
  })

  // Settings: keep this device's own choices, except remember the backup's sample switch if nothing is set yet.
  if (json.settings?.lastBackupAt) {
    const cur = await loadSettings()
    if (!cur.lastBackupAt || cur.lastBackupAt < json.settings.lastBackupAt) await updateSettings({ lastBackupAt: json.settings.lastBackupAt })
  }
  return r
}
