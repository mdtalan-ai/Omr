import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { IconExport, IconLog, IconNow, IconSettings } from './components/Icons'
import { ExportScreen } from './features/export/ExportScreen'
import { LogScreen } from './features/log/LogScreen'
import { NowScreen } from './features/now/NowScreen'
import { SettingsScreen } from './features/settings/SettingsScreen'
import { LockScreen, useLock } from './components/LockScreen'
import { useLiveQuery } from 'dexie-react-hooks'
import { loadSettings } from './db/settings'

/*
  The app shell: bottom tab bar on phones, sidebar on iPad and desktop.
  The open tab is kept in the address (#log, #export…) so reloads keep your place.
*/
const TABS = [
  { id: 'now', label: 'Now', Icon: IconNow, Screen: NowScreen },
  { id: 'log', label: 'Log', Icon: IconLog, Screen: LogScreen },
  { id: 'export', label: 'Export', Icon: IconExport, Screen: ExportScreen },
  { id: 'settings', label: 'Settings', Icon: IconSettings, Screen: SettingsScreen },
] as const
type TabId = (typeof TABS)[number]['id']

const fromHash = (): TabId => (TABS.find((t) => '#' + t.id === location.hash)?.id ?? 'now')

export default function App({ startLocked }: { startLocked: boolean }) {
  // null while loading: until then, trust what main.tsx found at startup.
  const hasPass = useLiveQuery(() => loadSettings().then((s) => !!s.passHash), [], null)
  const { locked, unlock } = useLock(hasPass ?? startLocked, startLocked)
  const [tab, setTab] = useState<TabId>(fromHash)
  useEffect(() => {
    const on = () => setTab(fromHash())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const open = (id: TabId) => {
    history.replaceState(null, '', id === 'now' ? location.pathname : '#' + id)
    setTab(id)
    scrollTo({ top: 0 })
  }
  const { Screen } = TABS.find((t) => t.id === tab)!

  return (
    // reducedMotion="user": follows the device's Reduce Motion setting.
    <MotionConfig reducedMotion="user">
      {locked && <LockScreen onUnlock={unlock} />}
      <div className="min-h-dvh md:flex" aria-hidden={locked || undefined} inert={locked || undefined}>
        {/* Sidebar (iPad / desktop) */}
        <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-e border-line px-4 py-8 md:flex">
          <div className="mb-10 px-3">
            <span lang="fa" className="block text-[34px] font-semibold leading-none">عمر</span>
            <span className="mt-1 block text-[13px] text-muted">Omr</span>
          </div>
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => open(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[16px] transition-colors ${tab === id ? 'bg-surface font-medium text-ink' : 'text-muted hover:text-ink'}`}
            >
              <Icon /> {label}
            </button>
          ))}
        </nav>

        <main className="flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              <Screen />
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Bottom tab bar (phone) */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
          <div className="mx-auto flex max-w-md">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => open(id)}
                aria-current={tab === id ? 'page' : undefined}
                className={`flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[12px] ${tab === id ? 'text-ink' : 'text-muted'}`}
              >
                <Icon size={23} />
                {label}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </MotionConfig>
  )
}
