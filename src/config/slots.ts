// The three times of day. Times are stored as "minutes after midnight" (8:00 → 480).

export type Slot = 'morning' | 'midday' | 'night'

export const SLOTS: Slot[] = ['morning', 'midday', 'night']

export const SLOT_INFO: Record<Slot, { label: string; fa: string }> = {
  morning: { label: 'Morning', fa: 'صبح' },
  midday: { label: 'Midday', fa: 'ظهر' },
  night: { label: 'Night', fa: 'شب' },
}

export const DEFAULT_TIMES = {
  /** A new journal day starts at 4:00, so an answer at 00:30 counts as the previous night. */
  dayStartMin: 4 * 60,
  /** Morning lasts until 11:00. */
  middayStartMin: 11 * 60,
  /** Midday lasts until 17:00; Night after that. */
  nightStartMin: 17 * 60,
}
