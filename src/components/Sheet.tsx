import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { IconClose } from './Icons'

/*
  A panel that rises from the bottom on phones and appears centred on larger screens.
  Closes with the × button, a tap outside, or the Escape key.
*/
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    setTimeout(() => closeRef.current?.focus(), 50)
    return () => {
      removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prevFocus?.focus?.()
    }
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end justify-center md:items-center md:p-6">
          <motion.div className="absolute inset-0 bg-[#0b0a14]/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[max(env(safe-area-inset-bottom),24px)] pt-4 md:max-w-xl md:rounded-[28px] md:px-8 md:pb-8"
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="sticky top-0 -mx-1 flex justify-end">
              <button ref={closeRef} onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full text-muted hover:text-ink">
                <IconClose />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
