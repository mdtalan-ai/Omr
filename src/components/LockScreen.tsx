import { useEffect, useState } from 'react'
import { checkPasscode } from '../lib/passcode'
import { PinPad } from './PinPad'

/*
  Covers the app until the passcode is entered.
  It locks again when Omr has been in the background for 2 minutes.
*/
const RELOCK_MS = 2 * 60_000

export function useLock(enabled: boolean, startLocked: boolean) {
  const [locked, setLocked] = useState(startLocked)
  useEffect(() => {
    if (!enabled) { setLocked(false); return }
    let hiddenAt = 0
    const on = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > RELOCK_MS) setLocked(true)
    }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [enabled])
  return { locked, unlock: () => setLocked(false) }
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [wrong, setWrong] = useState(0)
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ground px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <span lang="fa" className="mb-8 text-[40px] font-semibold leading-none">عمر</span>
      <PinPad
        title="Enter passcode"
        hint={wrong ? 'Wrong passcode. Try again.' : ''}
        onDone={async (code) => {
          if (await checkPasscode(code)) { onUnlock(); return true }
          setWrong((n) => n + 1)
          return false
        }}
      />
    </div>
  )
}
