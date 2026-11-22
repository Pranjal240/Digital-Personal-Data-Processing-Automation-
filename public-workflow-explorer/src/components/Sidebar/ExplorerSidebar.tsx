/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Left index: a narrow rail that opens an index panel (stages, agents, filters). The panel overlays
 * the canvas instead of squeezing it, so the diagram never reflows when you browse.
 */

import React, { useState } from 'react'
import { Layers, Bot, ListFilter, X, Search } from 'lucide-react'
import type { AgentInfo, StageInfo, NodeCategory } from '../../types/workflow'
import { STAGE_STATS } from '../../utils/graphData'
import { STAGE_ORDER } from '../../utils/layout'
import { workflowData } from '../../utils/graphData'

type Tab = 'stages' | 'agents' | 'filter'

interface Props {
  agents: AgentInfo[]
  stages: StageInfo[]
  searchQuery: string
  onSearchChange: (q: string) => void
  activeCategory: NodeCategory | 'all'
  onSelectCategory: (c: NodeCategory | 'all') => void
  activeStageId: string | null
  onSelectStage: (id: string | null) => void
  onFocusAgent: (agentId: string) => void
  selectedAgentId: string | null
  open: boolean
  onToggle: () => void
}

const CATS: { id: NodeCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All nodes' },
  { id: 'agent', label: 'AI agents' },
  { id: 'model', label: 'Language models' },
  { id: 'tool', label: 'Agent tools' },
  { id: 'memory', label: 'Chat memory' },
  { id: 'trigger', label: 'Triggers' },
  { id: 'http', label: 'FastAPI calls' },
  { id: 'database', label: 'PostgreSQL' },
  { id: 'code', label: 'JS code' },
  { id: 'condition', label: 'If gates' },
  { id: 'router', label: 'Switches' },
  { id: 'notification', label: 'Gmail' },
  { id: 'humanGate', label: 'Human gate' },
]

const catCount = (c: NodeCategory | 'all') =>
  workflowData.nodes.filter((n) => n._meta.category !== 'stickyNote' && (c === 'all' || n._meta.category === c)).length

export const ExplorerSidebar: React.FC<Props> = ({
  agents,
  stages,
  searchQuery,
  onSearchChange,
  activeCategory,
  onSelectCategory,
  activeStageId,
  onSelectStage,
  onFocusAgent,
  selectedAgentId,
  open,
  onToggle,
}) => {
  const [tab, setTab] = useState<Tab>('stages')

  const rail: { id: Tab; icon: React.ReactNode; label: string }[] = [
    { id: 'stages', icon: <Layers size={17} aria-hidden />, label: 'Stages' },
    { id: 'agents', icon: <Bot size={17} aria-hidden />, label: 'Agents' },
    { id: 'filter', icon: <ListFilter size={17} aria-hidden />, label: 'Filter' },
  ]

  const pick = (t: Tab) => {
    if (open && tab === t) onToggle()
    else {
      setTab(t)
      if (!open) onToggle()
    }
  }

  const stageTitle = (id: string) => {
    const s = stages.find((x) => x.id === id)
    return s ? s.title : id.replace('stage-', 'Stage ')
  }

  return (
    <>
      {/* rail (desktop) */}
      <div
        className="hidden md:flex flex-col items-center gap-1 py-2 w-12 shrink-0 border-r"
        style={{ background: 'var(--surface)', borderColor: 'var(--hair-strong)' }}
        role="toolbar"
        aria-label="Index"
        aria-orientation="vertical"
      >
        {rail.map((r) => (
          <button
            key={r.id}
            className="btn btn--icon btn--ghost"
            aria-pressed={open && tab === r.id}
            onClick={() => pick(r.id)}
            aria-label={r.label}
            title={r.label}
          >
            {r.icon}
          </button>
        ))}
      </div>

      {open && (
        <div
          className="panel panel--pop fade-in absolute z-40 top-0 bottom-0 left-0 md:left-12 w-full md:w-[320px] flex flex-col border-0 md:border-r"
          role="region"
          aria-label="Index"
        >
          <div className="flex items-center justify-between px-3 h-11 border-b shrink-0" style={{ borderColor: 'var(--hair)' }}>
            <div className="seg" role="tablist" aria-label="Index sections">
              {rail.map((r) => (
                <button key={r.id} role="tab" aria-selected={tab === r.id} aria-pressed={tab === r.id} onClick={() => setTab(r.id)}>
                  {r.label}
                </button>
              ))}
            </div>
            <button className="btn btn--sm btn--icon btn--ghost" onClick={onToggle} aria-label="Close index">
              <X size={15} aria-hidden />
            </button>
          </div>

          <div className="px-3 py-2.5 border-b shrink-0" style={{ borderColor: 'var(--hair)' }}>
            <label className="flex items-center gap-2 px-2.5 h-9 border" style={{ borderColor: 'var(--hair-strong)', background: 'var(--surface-2)', borderRadius: 3 }}>
              <Search size={14} aria-hidden style={{ color: 'var(--ink-3)' }} />
              <input
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Dim everything except..."
                className="flex-1 bg-transparent outline-none text-[13px]"
                style={{ color: 'var(--ink)', userSelect: 'text' }}
                aria-label="Filter nodes by text"
              />
            </label>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {tab === 'stages' && (
              <ol>
                {STAGE_ORDER.map((id) => {
                  const st = STAGE_STATS[id]
                  const on = activeStageId === id
                  return (
                    <li key={id}>
                      <button
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-left border-b"
                        style={{ borderColor: 'var(--hair)', borderLeft: `5px solid var(--st-${id.replace('stage-', '')})`, background: on ? 'color-mix(in srgb, var(--signal) 16%, var(--surface))' : 'transparent', color: 'var(--ink)' }}
                        onClick={() => onSelectStage(on ? null : id)}
                        aria-pressed={on}
                      >
                        <span className="mono text-[13px] font-bold w-8 shrink-0" style={{ color: `var(--st-${id.replace('stage-', '')})` }}>{id.replace('stage-', '').toUpperCase()}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[13px] font-semibold leading-tight truncate">{stageTitle(id).replace(/\s*\(.*\)$/, '')}</span>
                          <span className="block mono text-[10px] mt-1 opacity-70">
                            {st?.nodes ?? 0} nodes{st?.agents ? ` / ${st.agents} agent${st.agents > 1 ? 's' : ''}` : ''} / {st?.guarded ?? 0} guarded
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}

            {tab === 'agents' && (
              <ul>
                {agents.map((a) => {
                  const on = selectedAgentId === a.id
                  return (
                    <li key={a.id}>
                      <button
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left border-b acc-${a.id.toLowerCase()}`}
                        style={{ borderColor: 'var(--hair)', borderLeft: '5px solid var(--accent)', background: on ? 'color-mix(in srgb, var(--signal) 16%, var(--surface))' : 'transparent', color: 'var(--ink)' }}
                        onClick={() => onFocusAgent(a.id)}
                        aria-pressed={on}
                      >
                        <span className="mono text-[12px] font-bold w-8 shrink-0" style={{ color: 'var(--accent)' }}>{a.id}</span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[13px] font-semibold leading-tight truncate">{a.name.replace(/^Agent \d+:\s*/, '')}</span>
                          <span className="block mono text-[10px] mt-1 opacity-70 truncate">{a.stageName.replace(/^Row \d+\w*:\s*/, '')}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            {tab === 'filter' && (
              <ul className="py-1">
                {CATS.map((c) => {
                  const on = activeCategory === c.id
                  return (
                    <li key={c.id}>
                      <button
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left"
                        style={{ background: on ? 'color-mix(in srgb, var(--signal) 16%, var(--surface))' : 'transparent', color: 'var(--ink)' }}
                        onClick={() => onSelectCategory(c.id)}
                        aria-pressed={on}
                      >
                        <span className="text-[13px] font-medium">{c.label}</span>
                        <span className="mono text-[11px] opacity-70">{catCount(c.id)}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  )
}
