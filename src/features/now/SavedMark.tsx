import { motion, useReducedMotion } from 'framer-motion'

/* A soft "saved" moment after finishing a check-in: a circle draws itself, then a check. */
export function SavedMark() {
  const reduce = useReducedMotion()
  const t = (delay: number) => ({ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : delay, ease: [0.22, 1, 0.36, 1] as const })
  return (
    <div className="flex flex-col items-center py-10" role="status">
      <svg width="88" height="88" viewBox="0 0 88 88" fill="none" aria-hidden="true">
        <motion.circle cx="44" cy="44" r="38" stroke="var(--accent)" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={t(0)} />
        <motion.path d="M29 45l10 10 20-22" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={t(0.45)} />
      </svg>
      <motion.p className="mt-4 text-[17px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={t(0.7)}>
        Saved
      </motion.p>
    </div>
  )
}
