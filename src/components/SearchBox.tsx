import { useEffect, useMemo, useRef, useState } from 'react'
import { search, type SearchResult } from '../data/anatomy'

const KIND_LABEL: Record<SearchResult['kind'], string> = { muscle: '肌群', exercise: '动作', action: '关节活动' }

export function SearchBox({ onPick }: { onPick: (r: SearchResult) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const results = useMemo(() => search(q), [q])

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const choose = (r: SearchResult) => {
    onPick(r)
    setQ('')
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative w-full sm:w-72">
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, results.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && results[active]) choose(results[active])
          else if (e.key === 'Escape') setOpen(false)
        }}
        placeholder="搜索肌群 / 动作 / 关节活动，如「卧推」"
        aria-label="全局搜索"
        role="combobox"
        aria-expanded={open && results.length > 0}
        autoComplete="off"
        className="w-full rounded-lg border border-line bg-raised px-3 py-2 pr-8 text-base text-ink sm:py-1.5 sm:text-sm outline-none transition placeholder:text-muted focus:border-amber-400/70"
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">⌕</span>
      {open && q.trim() && (
        <ul role="listbox" className="absolute left-0 right-0 top-full z-40 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted">没有匹配结果</li>}
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.label}-${i}`} role="option" aria-selected={i === active}>
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(r)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${i === active ? 'bg-raised' : ''}`}
              >
                <span className="w-12 shrink-0 rounded bg-overlay px-1.5 py-0.5 text-center text-[11px] text-muted">{KIND_LABEL[r.kind]}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{r.label}</span>
                  <span className="block truncate text-xs text-muted">{r.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
