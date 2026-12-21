import { db } from '../db/db'

/*
  How much space your recordings take, and freeing space by removing old video files.
  Removing a video keeps its summary, length and date, so your exports stay complete.
*/

export interface StorageInfo {
  voiceBytes: number
  videoBytes: number
  voiceCount: number
  videoCount: number
  removedCount: number
  /** What the browser reports for the whole app, if available. */
  usage?: number
  quota?: number
}

export async function storageInfo(): Promise<StorageInfo> {
  const media = await db.media.toArray()
  const info: StorageInfo = { voiceBytes: 0, videoBytes: 0, voiceCount: 0, videoCount: 0, removedCount: 0 }
  for (const m of media) {
    if (!m.blob) { info.removedCount++; continue }
    if (m.kind === 'voice') { info.voiceBytes += m.blob.size; info.voiceCount++ }
    else { info.videoBytes += m.blob.size; info.videoCount++ }
  }
  try {
    const est = await navigator.storage?.estimate?.()
    info.usage = est?.usage
    info.quota = est?.quota
  } catch { /* not available */ }
  return info
}

/** Videos (with a file) recorded before this many days ago. */
export async function oldVideos(days: number) {
  const before = Date.now() - days * 86_400_000
  return (await db.media.where('kind').equals('video').toArray()).filter((m) => m.blob && m.createdAt < before)
}

/** Remove the video files but keep the summaries. Returns bytes freed. */
export async function removeOldVideos(days: number): Promise<number> {
  const list = await oldVideos(days)
  let freed = 0
  await db.transaction('rw', db.media, async () => {
    for (const m of list) {
      freed += m.blob?.size ?? 0
      await db.media.update(m.id, { blob: undefined })
    }
  })
  return freed
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${Math.round(n / 1024)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`
  return `${(n / 1024 ** 3).toFixed(1)} GB`
}
