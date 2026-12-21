import { db } from './db'

/** Change the text of an answer. `updatedAt` lets the export know it was edited. */
export async function updateEntryText(id: string, text: string) {
  await db.entries.update(id, { text, updatedAt: Date.now() })
}

/** Delete an answer and any recordings attached to it. */
export async function deleteEntry(id: string) {
  await db.transaction('rw', db.entries, db.media, async () => {
    await db.media.where('entryId').equals(id).delete()
    await db.entries.delete(id)
  })
}
