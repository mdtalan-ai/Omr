import { SLOT_INFO, type Slot } from '../config/slots'

/*
  A web app can't reliably send notifications on iPhone without a server,
  so Omr makes a calendar file instead: one event that repeats every day at your
  reminder time, with an alert. Open it once and your iPhone Calendar reminds you.
*/
/** One calendar file with a daily event for each reminder that's switched on. */
export function remindersIcs(list: { slot: Slot; min: number }[], appUrl: string): { name: string; text: string } {
  const events = list.map(({ slot, min }) => eventLines(slot, min, appUrl)).flat()
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Omr//Journal//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Omr', ...events, 'END:VCALENDAR']
  return { name: 'Omr_reminders.ics', text: lines.join('\r\n') + '\r\n' }
}

function eventLines(slot: Slot, min: number, appUrl: string): string[] {
  const p = (n: number) => String(n).padStart(2, '0')
  // Start tomorrow, so today's reminder doesn't fire for a time that has passed.
  const d = new Date()
  d.setDate(d.getDate() + 1)
  const date = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const time = `${p(Math.floor(min / 60))}${p(min % 60)}00`
  const now = new Date()
  const stamp = `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}Z`
  const label = SLOT_INFO[slot].label
  return [
    'BEGIN:VEVENT',
    `UID:omr-${slot}-${Date.now()}@omr.local`,
    `DTSTAMP:${stamp}`,
    // "Floating" local time: always at this hour wherever you are.
    `DTSTART:${date}T${time}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:Omr: ${label} check-in`,
    'DESCRIPTION:Three questions\\, under a minute.',
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:Omr: ${label} check-in`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
  ]
}
