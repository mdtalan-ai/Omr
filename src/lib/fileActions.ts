/*
  Getting a text file out of the app: download it, share it (iPhone share sheet,
  so you can send it straight to the Claude app), or copy its text.
  Nothing is uploaded anywhere by Omr itself.
*/

/** Save a file to Downloads (on iPhone this opens a preview you can save to Files). */
export function downloadText(name: string, text: string, type = 'text/markdown;charset=utf-8') {
  downloadBlob(name, new Blob([text], { type }))
}

export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Can this device share files (the iPhone share sheet)? */
export function canShareFiles(): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] })
  } catch {
    return false
  }
}

/** Open the share sheet with the file. */
export async function shareText(name: string, text: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  // Some phones only accept plain text files; the .md name is kept either way.
  for (const type of ['text/markdown', 'text/plain']) {
    const file = new File([text], name, { type })
    if (!navigator.canShare?.({ files: [file] })) continue
    try {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return 'cancelled'
      throw e
    }
  }
  return 'unsupported'
}

/** Copy text to the clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older fallback
    const t = document.createElement('textarea')
    t.value = text
    t.style.position = 'fixed'
    t.style.opacity = '0'
    document.body.append(t)
    t.select()
    const ok = document.execCommand('copy')
    t.remove()
    return ok
  }
}

/** Open the share sheet with any file (backup .zip, calendar .ics). */
export async function shareBlob(name: string, blob: Blob, type: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([blob], name, { type })
  if (!navigator.canShare?.({ files: [file] })) return 'unsupported'
  try {
    await navigator.share({ files: [file], title: name })
    return 'shared'
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') return 'cancelled'
    throw e
  }
}
