import { motion } from 'framer-motion'

/* A segmented control. The highlight slides to the chosen option. */
export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { id: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full border border-line p-1">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`relative min-h-10 flex-auto rounded-full px-3 text-[15px] transition-colors ${value === o.id ? 'text-ground' : 'text-muted hover:text-ink'}`}
        >
          {value === o.id && (
            <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
          )}
          <span className="relative whitespace-nowrap">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
