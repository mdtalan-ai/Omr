/*
  ───────────────────────────────────────────────
  EDIT HERE: the questions Omr asks you.
  ───────────────────────────────────────────────
  - `id` must stay the same forever once you have entries (it links answers to questions).
  - `text` is shown exactly as written.
  - `label` is a short English name used in the export.
  - `short` is the one-word name on the Log filter buttons.
  To add a question, add a new line with a new id.
*/
export interface Question {
  id: string
  text: string
  label: string
  short: string
}

export const QUESTIONS: Question[] = [
  { id: 'self', text: 'نظرت درباره خودت', label: 'About myself', short: 'من' },
  { id: 'life', text: 'نظرت درباره زندگی', label: 'About life', short: 'زندگی' },
  { id: 'future', text: 'نظرت درباره آینده', label: 'About the future', short: 'آینده' },
]

/*
  EDIT HERE: the instruction block placed at the top of every export file,
  for you to use in a Claude chat.
*/
export const CLAUDE_INSTRUCTIONS =
  'These are my personal journal entries. I answer 3 questions (about myself, about life, about the future) three times a day: morning, midday, night. Please find patterns in my mood and thinking, compare mornings vs. nights, show how my views have changed over time, and point out anything you notice. Reply in Persian.'
