import { QUESTIONS } from '../config/questions'
import { SLOTS, type Slot } from '../config/slots'
import { localDate, slotAt, slotIndex } from '../lib/time'
import { db, newId, type Checkin, type Entry } from './db'
import { DEFAULT_SETTINGS, loadSettings, updateSettings } from './settings'

/*
  Sample entries so you can see the design right away.
  They are marked `isSample`, so turning them off (Settings) removes only them,
  never your own entries.
*/

const ANSWERS: Record<string, string[]> = {
  self: [
    'امروز صبح آرام‌تر از همیشه بیدار شدم. حس می‌کنم کمی صبورتر شده‌ام.',
    'Tired, but in a good way. I finally finished the drawings I kept postponing.',
    'کمی بی‌حوصله‌ام. شاید چون دیشب دیر خوابیدم.',
    'I noticed I was kinder to myself today when things went wrong.',
    'احساس می‌کنم بیشتر از قبل به حرف دلم گوش می‌دهم.',
    'Restless. Too much coffee, too little walking.',
    'امشب از خودم راضی‌ام؛ کارهای کوچک را یکی‌یکی انجام دادم.',
  ],
  life: [
    'زندگی این روزها ساده‌تر به نظر می‌رسد. یک چای گرم و نور صبح کافی است.',
    'Life feels busy but full. A long call with my sister made the day.',
    'گاهی فکر می‌کنم زندگی خیلی سریع می‌گذرد و من فقط تماشا می‌کنم.',
    'The rain this afternoon slowed everything down. I liked that.',
    'قدر لحظه‌های کوچک را بیشتر می‌دانم: یک پیاده‌روی، یک کتاب خوب.',
    'Work took most of the day. I want more space for people.',
    'زندگی پر از چیزهایی است که هنوز یاد نگرفته‌ام. این امیدوارم می‌کند.',
  ],
  future: [
    'به آینده با کمی نگرانی ولی بیشتر با امید نگاه می‌کنم.',
    'I want to start the new project in spring. Writing it down makes it real.',
    'دوست دارم سال آینده بیشتر سفر کنم و کمتر برنامه بریزم.',
    'Not sure yet. And that is okay for now.',
    'فکر می‌کنم قدم‌های کوچک امروز، آینده را می‌سازند.',
    'I see a calmer version of me in a year. Fewer screens, more mornings outside.',
    'آینده برایم مثل صبح زود است؛ هنوز روشن نشده ولی نزدیک است.',
  ],
}

const SLOT_HOUR: Record<Slot, [number, number]> = { morning: [8, 12], midday: [13, 6], night: [21, 40] }

export async function addSampleData(now = new Date()) {
  const settings = await loadSettings()
  const currentSlot = slotAt(now, settings)
  const checkins: Checkin[] = []
  const entries: Entry[] = []
  let k = 0

  for (let daysAgo = 8; daysAgo >= 0; daysAgo--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12)
    const day = localDate(date)
    for (const slot of SLOTS) {
      // Leave a few gaps so missed slots show in the calendar and log.
      if ((daysAgo === 3 && slot === 'midday') || (daysAgo === 6 && slot === 'night') || (daysAgo === 5 && slot === 'morning')) continue
      // Today: only a finished morning, and only if morning is already behind you.
      if (daysAgo === 0 && (slot !== 'morning' || slotIndex(currentSlot) === 0)) continue

      const [h, m] = SLOT_HOUR[slot]
      const t = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m + (k % 7) * 3).getTime()
      const c: Checkin = { id: newId(), day, slot, startedAt: t, completedAt: t + 70_000, status: 'done', step: 2, isSample: true }
      checkins.push(c)
      QUESTIONS.forEach((q, qi) => {
        // Skip one question now and then, like real life.
        if ((k + qi) % 11 === 5) return
        const list = ANSWERS[q.id] ?? ANSWERS.self
        const at = t + qi * 20_000
        entries.push({
          id: newId(), checkinId: c.id, day, slot, questionId: q.id, questionText: q.text,
          text: list[(k + qi * 2) % list.length], createdAt: at, updatedAt: at, isSample: true,
        })
      })
      k++
    }
  }
  await db.transaction('rw', db.checkins, db.entries, async () => {
    await db.checkins.bulkAdd(checkins)
    await db.entries.bulkAdd(entries)
  })
}

export async function removeSampleData() {
  await db.transaction('rw', db.checkins, db.entries, async () => {
    await db.entries.filter((e) => !!e.isSample).delete()
    await db.checkins.filter((c) => !!c.isSample).delete()
  })
}

/** Turn sample entries on or off (Settings switch). */
export async function setSampleData(on: boolean) {
  await removeSampleData()
  if (on) await addSampleData()
  await updateSettings({ sampleData: on })
}

/** First launch: save default settings, ask the browser to keep our data, and add sample entries. */
export async function initApp() {
  // Ask the browser not to clear Omr's data when storage runs low (helps on iPhone).
  navigator.storage?.persist?.().catch(() => {})
  const row = await db.settings.get('app')
  if (!row) {
    await updateSettings({})
    if (DEFAULT_SETTINGS.sampleData) await addSampleData()
  }
}
