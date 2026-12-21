import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_TIMES, type Slot } from '../config/slots'
import { db } from './db'

/** Everything you can change in Settings. More fields arrive in later stages. */
export interface Settings {
  dayStartMin: number
  middayStartMin: number
  nightStartMin: number
  sampleData: boolean
  /** The short note before the first microphone / camera permission was shown. */
  micExplained: boolean
  camExplained: boolean
  /** Reminder time (minutes after midnight) and on/off for each slot. */
  reminders: Record<Slot, { on: boolean; min: number }>
  /** When the last full backup was made (ms), if ever. */
  lastBackupAt?: number
  /** App passcode, stored only as a salted hash. Empty = no passcode. */
  passHash?: string
  passSalt?: string
}

export const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_TIMES,
  // Sample entries: on while testing on the computer, off in the published app (turn them on in Settings).
  sampleData: import.meta.env.DEV,
  micExplained: false,
  camExplained: false,
  reminders: { morning: { on: true, min: 8 * 60 }, midday: { on: true, min: 13 * 60 }, night: { on: true, min: 21 * 60 } },
}

export async function loadSettings(): Promise<Settings> {
  const row = await db.settings.get('app')
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function updateSettings(patch: Partial<Settings>) {
  const current = await loadSettings()
  await db.settings.put({ key: 'app', value: { ...current, ...patch } })
}

/** React hook: current settings, updating live when they change. */
export function useSettings(): Settings {
  const row = useLiveQuery(() => db.settings.get('app'))
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) }
}
