/*
  Makes text easier to search:
  - lower case for English
  - Arabic ي / ك become Persian ی / ک (keyboards mix them)
  - the half-space (ZWNJ) and Arabic vowel marks are ignored
  So "میخواهم" finds "می‌خواهم".
*/
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u200c\u200e\u200f]/g, '')
}
