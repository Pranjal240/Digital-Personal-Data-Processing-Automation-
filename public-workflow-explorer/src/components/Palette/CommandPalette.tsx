/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'

export interface PaletteItem {
  id: string
  group: string
  label: string
  hint?: string
  keywords?: string
  run: () => void
}

interface Props {
  open: boolean
  onClose: () => void
  items: PaletteItem[]
}

function score(item: PaletteItem, q: string[]): number {
  if (!q.length) return 1
  const hay = `${item.label} ${item.hint ?? ''} ${item.keywords ?? ''} ${item.group}`.toLowerCase()
  let s = 0
  for (const t of q) {
    const at = hay.indexOf(t)
    if (at < 0) return 0
    s += at === 0 ? 3 : item.label.toLowerCase().includes(t) ? 2 : 1
  }
  return s
}

const PaletteInner: React.FC<Omit<Props, 'open'>> = ({ onClose, items }) => {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const results = useMemo(() => {
    const q = query.toLowerCase().split(/\s+/).filter(Boolean)
    return items
      .map((it) => ({ it, s: score(it, q) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 60)
      .map((r) => r.it)
  }, [items, query])

  useEffect(() => {
    const el = listRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const choose = (it?: PaletteItem) => {
    if (!it) return
    onClose()
    it.run()
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(results[cursor])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-3 fade-in" style={{ background: 'rgba(8,10,14,0.55)' }} onMouseDown={onClose}>
      <div
        className="panel panel--pop w-full max-w-xl flex flex-col"
        style={{ maxHeight: '70vh' }}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      >
        <div className="flex items-center gap-3 px-4 h-12 border-b" style={{ borderColor: 'var(--hair)' }}>
          <Search size={16} aria-hidden style={{ color: 'var(--ink-3)' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setCursor(0)
            }}
            placeholder="Jump to a node, agent, stage or scenario, or run an action"
            className="flex-1 bg-transparent outline-none text-[14px]"
            style={{ color: 'var(--ink)', userSelect: 'text' }}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-autocomplete="list"
          />
          <span className="kbd">Esc</span>
        </div>
        <div ref={listRef} id="cmdk-list" role="listbox" className="overflow-y-auto py-1">
          {results.length === 0 && (
            <div className="px-4 py-6 text-[13px]" style={{ color: 'var(--ink-3)' }}>
              Nothing matches "{query}".
            </div>
          )}
          {results.map((it, i) => {
            const head = i === 0 || results[i - 1].group !== it.group
            return (
              <React.Fragment key={it.id}>
                {head && (
                  <div className="eyebrow px-4 pt-3 pb-1.5" style={{ fontSize: 9.5 }}>
                    {it.group}
                  </div>
                )}
                <button
                  role="option"
                  aria-selected={i === cursor}
                  className="cmdk-item"
                  onMouseMove={() => setCursor(i)}
                  onClick={() => choose(it)}
                >
                  <span className="flex-1 truncate">{it.label}</span>
                  {it.hint && <span className="tag mono shrink-0">{it.hint}</span>}
                </button>
              </React.Fragment>
            )
          })}
        </div>
        <div className="flex items-center gap-4 px-4 h-9 border-t mono text-[10px]" style={{ borderColor: 'var(--hair)', color: 'var(--ink-3)' }}>
          <span>
            <span className="kbd">↑</span> <span className="kbd">↓</span> move
          </span>
          <span>
            <span className="kbd">Enter</span> select
          </span>
          <span className="ml-auto">{results.length} results</span>
        </div>
      </div>
    </div>
  )
}

export const CommandPalette: React.FC<Props> = ({ open, onClose, items }) => (open ? <PaletteInner onClose={onClose} items={items} /> : null)
