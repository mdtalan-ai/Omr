// Simple line icons used in the navigation and buttons.
type P = { size?: number }
const base = (size = 22) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true })

export const IconNow = ({ size }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" /></svg>
)
export const IconLog = ({ size }: P) => (
  <svg {...base(size)}><path d="M5 6.5h14M5 12h14M5 17.5h9" /></svg>
)
export const IconExport = ({ size }: P) => (
  <svg {...base(size)}><path d="M12 15V4M8 8l4-4 4 4M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" /></svg>
)
export const IconSettings = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
)
export const IconBack = ({ size }: P) => (
  <svg {...base(size)}><path d="M14.5 6 8.5 12l6 6" /></svg>
)
export const IconText = ({ size }: P) => (
  <svg {...base(size)}><path d="M6 7h12M6 12h12M6 17h7" /></svg>
)
export const IconVoice = ({ size }: P) => (
  <svg {...base(size)}><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></svg>
)
export const IconVideo = ({ size }: P) => (
  <svg {...base(size)}><rect x="3.5" y="6.5" width="12" height="11" rx="2" /><path d="m15.5 10.5 5-3v9l-5-3" /></svg>
)
export const IconSearch = ({ size }: P) => (
  <svg {...base(size)}><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
)
export const IconCalendar = ({ size }: P) => (
  <svg {...base(size)}><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></svg>
)
export const IconClose = ({ size }: P) => (
  <svg {...base(size)}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
)
export const IconFilter = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 7h16M7 12h10M10 17h4" /></svg>
)
export const IconNext = ({ size }: P) => (
  <svg {...base(size)}><path d="M9.5 6l6 6-6 6" /></svg>
)
