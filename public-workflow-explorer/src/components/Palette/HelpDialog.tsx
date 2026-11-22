/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useEffect } from 'react'
import { X } from 'lucide-react'

const KEYS: [string[], string][] = [
  [['Ctrl', 'K'], 'Command palette'],
  [['F'], 'Open or close the flow simulator'],
  [['Space'], 'Play or pause the run'],
  [['←', '→'], 'Previous or next step'],
  [['1'], 'Vertical view'],
  [['2'], 'Horizontal view'],
  [['3'], 'Authored view'],
  [['4'], 'Free view (drag nodes)'],
  [['L'], 'Show or hide loop and shared wires'],
  [['R'], 'Resilience view'],
  [['Esc'], 'Clear selection, close panels'],
  [['?'], 'This help'],
]

const SHAPES: [string, string][] = [
  ['Notched module', 'AI agent. Three sockets: model, memory, tools. Error port leads to its fallback agent.'],
  ['Rounded start', 'Trigger or error trigger. A run begins here.'],
  ['Chamfered gate', 'If or Switch. Labelled output ports: true, false, A3 to A6.'],
  ['Arrow tag, points out', 'HTTP call to the FastAPI backend.'],
  ['Arrow tag, points in', 'HTTP response to the caller.'],
  ['Disc stack', 'PostgreSQL step.'],
  ['Gutter + line numbers', 'JavaScript code step. The first lines of the real code are shown.'],
  ['Dashed outline', 'Human gate. The run waits for a person.'],
  ['Octagon', 'Stop and error.'],
]

interface Props {
  open: boolean
  onClose: () => void
}

export const HelpDialog: React.FC<Props> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 fade-in" style={{ background: 'rgba(8,10,14,0.55)' }} onMouseDown={onClose}>
      <div
        className="panel panel--pop w-full max-w-3xl max-h-[88vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Shortcuts and legend"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 h-12 border-b sticky top-0" style={{ borderColor: 'var(--hair)', background: 'var(--surface)' }}>
          <h2 className="text-[14px] font-bold">Shortcuts and legend</h2>
          <button className="btn btn--sm btn--icon btn--ghost" onClick={onClose} aria-label="Close">
            <X size={15} aria-hidden />
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-6 p-5">
          <section>
            <div className="eyebrow mb-3">Keyboard</div>
            <ul className="flex flex-col gap-2">
              {KEYS.map(([keys, label]) => (
                <li key={label} className="flex items-center justify-between gap-3 text-[13px]">
                  <span style={{ color: 'var(--ink-2)' }}>{label}</span>
                  <span className="flex gap-1 shrink-0">
                    {keys.map((k) => (
                      <span key={k} className="kbd">
                        {k}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <div className="eyebrow mb-3">Shapes</div>
            <ul className="flex flex-col gap-2.5">
              {SHAPES.map(([name, text]) => (
                <li key={name} className="text-[12.5px] leading-snug">
                  <strong>{name}.</strong> <span style={{ color: 'var(--ink-2)' }}>{text}</span>
                </li>
              ))}
            </ul>
            <div className="eyebrow mt-5 mb-3">Wires and states</div>
            <ul className="flex flex-col gap-1.5 text-[12.5px]" style={{ color: 'var(--ink-2)' }}>
              <li>
                <b style={{ color: 'var(--up)' }}>Amber</b> before the selected step, <b style={{ color: 'var(--down)' }}>cyan</b> after it.
              </li>
              <li>
                <b style={{ color: 'var(--run)' }}>Blue</b> running, <b style={{ color: 'var(--ok)' }}>green</b> done, <b style={{ color: 'var(--fail)' }}>red</b> failed,{' '}
                <b style={{ color: 'var(--warn)' }}>amber</b> fallback, <b style={{ color: 'var(--wait)' }}>magenta</b> waiting for a person.
              </li>
              <li>Dashed model, tool and memory wires hang below each agent. Retry loops are hidden until you ask for them.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
