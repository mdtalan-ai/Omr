import { loadSettings, updateSettings } from '../db/settings'

/*
  The optional 4-digit passcode. It's never stored as-is: only a salted hash
  (PBKDF2-SHA256), kept on this device. It keeps a casual look at your phone out;
  it doesn't encrypt your entries.
*/

const toHex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const fromHex = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)))

/** Passcodes need the browser's crypto, which only works on https or localhost. */
export const passcodeAvailable = () => !!globalThis.crypto?.subtle && isSecureContext

async function hash(code: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' }, key, 256)
  return toHex(bits)
}

export async function setPasscode(code: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  await updateSettings({ passHash: await hash(code, salt), passSalt: toHex(salt) })
}

export async function clearPasscode() {
  await updateSettings({ passHash: undefined, passSalt: undefined })
}

export async function checkPasscode(code: string): Promise<boolean> {
  const s = await loadSettings()
  if (!s.passHash || !s.passSalt) return true
  return (await hash(code, fromHex(s.passSalt))) === s.passHash
}
