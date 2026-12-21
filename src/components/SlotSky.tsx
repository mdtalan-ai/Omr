import { motion, useReducedMotion } from 'framer-motion'
import type { Slot } from '../config/slots'

/*
  The sky illustration at the top of the check-in screen.
  - Morning: dawn gradient with the sun rising behind soft hills.
  - Midday: clear light with a full sun and one drifting cloud.
  - Night: deep blue with a crescent moon and a few twinkling stars.
  The front hill is painted with `var(--mood)`, the screen's own background,
  so the sky melts into the page with no hard edge.
*/
export function SlotSky({ slot, className = '' }: { slot: Slot; className?: string }) {
  return (
    <svg
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMax slice"
      className={`block h-full w-full ${className}`}
      aria-hidden="true"
    >
      {slot === 'morning' && <Morning />}
      {slot === 'midday' && <Midday />}
      {slot === 'night' && <Night />}
      {/* In dark mode, dim the bright skies a little. */}
      <rect width="400" height="240" fill="#0b0a14" style={{ opacity: 'var(--sky-dim)' }} />
      {/* Front hill: same colour as the page, so the picture blends into it. */}
      <path d="M0 214 C 90 196 170 204 240 211 S 350 202 400 206 V240 H0Z" fill="var(--mood)" />
    </svg>
  )
}

const rise = { initial: { y: 26, opacity: 0.6 }, animate: { y: 0, opacity: 1 }, transition: { duration: 2.4, ease: [0.22, 1, 0.36, 1] as const } }

function Morning() {
  return (
    <>
      <defs>
        <linearGradient id="m-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d8d2ea" />
          <stop offset="0.55" stopColor="#f0d5dd" />
          <stop offset="1" stopColor="#f9dcc4" />
        </linearGradient>
        <radialGradient id="m-glow">
          <stop offset="0" stopColor="#ffe2b4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffe2b4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#m-sky)" />
      <motion.g {...rise}>
        <circle cx="262" cy="186" r="96" fill="url(#m-glow)" />
        <circle cx="262" cy="186" r="30" fill="#f3a463" />
      </motion.g>
      <path d="M48 78 h64 M86 92 h44" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
      <path d="M0 190 C 70 166 130 174 200 184 S 330 170 400 180 V240 H0Z" fill="#e5c3cf" />
      <path d="M0 202 C 60 192 140 186 210 196 S 340 194 400 190 V240 H0Z" fill="#edcfd3" />
    </>
  )
}

function Midday() {
  const reduce = useReducedMotion()
  return (
    <>
      <defs>
        <linearGradient id="d-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bcd7ea" />
          <stop offset="0.6" stopColor="#e5eef1" />
          <stop offset="1" stopColor="#fbf1d8" />
        </linearGradient>
        <radialGradient id="d-glow">
          <stop offset="0" stopColor="#fff4cf" stopOpacity="1" />
          <stop offset="1" stopColor="#fff4cf" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#d-sky)" />
      <motion.g initial={{ scale: 0.92, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.6 }} style={{ transformOrigin: '296px 76px' }}>
        <circle cx="296" cy="76" r="78" fill="url(#d-glow)" />
        <circle cx="296" cy="76" r="27" fill="#f6c14d" />
      </motion.g>
      <motion.path
        d="M70 104 a14 14 0 0 1 26 -6 a18 18 0 0 1 32 8 a11 11 0 0 1 2 22 h-58 a12 12 0 0 1 -2 -24z"
        fill="#fff"
        fillOpacity="0.85"
        animate={reduce ? undefined : { x: [0, 26, 0] }}
        transition={{ duration: 60, repeat: Infinity, ease: 'easeInOut' }}
      />
      <path d="M0 192 C 80 176 150 182 220 190 S 340 178 400 186 V240 H0Z" fill="#eadfc6" />
      <path d="M0 204 C 70 196 150 192 220 200 S 340 198 400 194 V240 H0Z" fill="#efe6d1" />
    </>
  )
}

const STARS = [
  [40, 40, 1.2], [78, 96, 0.9], [150, 30, 1.4], [196, 70, 0.8], [232, 24, 1.1],
  [270, 88, 1.3], [318, 46, 0.9], [356, 104, 1.2], [372, 30, 0.8], [20, 120, 0.9], [120, 130, 0.7],
]

function Night() {
  const reduce = useReducedMotion()
  return (
    <>
      <defs>
        <linearGradient id="n-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e1430" />
          <stop offset="0.6" stopColor="#1f2852" />
          <stop offset="1" stopColor="#363b6c" />
        </linearGradient>
        <radialGradient id="n-glow">
          <stop offset="0" stopColor="#f2e8c8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f2e8c8" stopOpacity="0" />
        </radialGradient>
        <mask id="n-crescent">
          <rect width="400" height="240" fill="#fff" />
          <circle cx="122" cy="64" r="22" fill="#000" />
        </mask>
      </defs>
      <rect width="400" height="240" fill="url(#n-sky)" />
      {STARS.map(([x, y, r], i) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          r={r}
          fill="#fff"
          initial={{ opacity: 0.8 }}
          animate={reduce || i % 3 ? undefined : { opacity: [0.8, 0.25, 0.8] }}
          transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      <circle cx="110" cy="72" r="70" fill="url(#n-glow)" />
      <motion.circle {...rise} cx="110" cy="72" r="24" fill="#f2e8c8" mask="url(#n-crescent)" />
      <path d="M0 192 C 70 172 140 180 210 188 S 340 174 400 184 V240 H0Z" fill="#1a2046" />
      <path d="M0 204 C 70 194 150 190 220 198 S 340 196 400 192 V240 H0Z" fill="#242a54" />
    </>
  )
}

/* Small glyphs for each slot, used on chips and in lists. */
export function SlotGlyph({ slot, size = 18 }: { slot: Slot; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, 'aria-hidden': true }
  if (slot === 'morning')
    return (
      <svg {...common}>
        <path d="M3 17h18M7 17a5 5 0 0 1 10 0M12 6v2.5M5.5 9.5l1.6 1.6M18.5 9.5l-1.6 1.6" />
      </svg>
    )
  if (slot === 'midday')
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
      </svg>
    )
  return (
    <svg {...common}>
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" />
    </svg>
  )
}
