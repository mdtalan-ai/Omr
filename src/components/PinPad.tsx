import { motion, useAnimationControls } from 'framer-motion'
import { useEffect, useState } from 'react'

/*
  A 4-digit keypad, used by the lock screen and when setting a passcode.
  Works with taps and with a keyboard (digits and Backspace).
  `onDone` returns false for a wrong code, which shakes the dots and clears them.
*/
export function PinPad({ title, hint, onDone }: { title: string; hint?: string; onDone: (code: string) => Promise<boolean> | boolean }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const shake = useAnimationControls()

  const press = (d: string) => {
    if (busy) return
    if (d === 'del') return setCode((c) => c.slice(0, -1))
    setCode((c) => (c.length < 4 ? c + d : c))
  }

  useEffect(() => {
    if (code.length !== 4) return
    setBusy(true)
    void Promise.resolve(onDone(code)).then(async (ok) => {
      if (!ok) await shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.35 } })
      setCode('')
      setBusy(false)
    })
  }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  })

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']
  return (
    <div className="flex flex-col items-center">
      <p className="text-[22px] font-semibold">{title}</p>
      <p className="mt-1 min-h-6 text-[15px] text-muted" aria-live="polite">{hint}</p>
      <motion.div animate={shake} className="my-8 flex gap-5" aria-label={`${code.length} of 4 digits entered`} role="status">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`size-3.5 rounded-full border-2 border-ink transition-colors ${i < code.length ? 'bg-ink' : ''}`} />
        ))}
      </motion.div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4" dir="ltr">
        {keys.map((k, i) =>
          k === '' ? <span key={i} /> : (
            <button
              key={i}
              onClick={() => press(k)}
              aria-label={k === 'del' ? 'Delete digit' : k}
              className={`flex size-[72px] items-center justify-center rounded-full text-[28px] ${k === 'del' ? 'text-[16px] text-muted' : 'bg-surface active:bg-line'}`}
            >
              {k === 'del' ? 'Delete' : k}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
