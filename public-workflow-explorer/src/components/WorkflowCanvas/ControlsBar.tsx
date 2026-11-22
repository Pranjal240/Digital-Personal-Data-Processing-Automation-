/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React from 'react'
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, ArrowRight, ArrowDown, Map as MapIcon, Move, LayoutGrid, Play, Cable, ShieldCheck, Activity } from 'lucide-react'
import type { LayoutMode } from '../../utils/layout'

interface ControlsBarProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onFitView: () => void
  onResetLayout: () => void
  layoutMode: LayoutMode
  onChangeLayoutMode: (mode: LayoutMode) => void
  showMinimap: boolean
  onToggleMinimap: () => void
  showAux: boolean
  onToggleAux: () => void
  resilience: boolean
  onToggleResilience: () => void
  live: boolean
  onToggleLive: () => void
  flowOpen: boolean
  onToggleFlow: () => void
}

const MODES: { id: LayoutMode; label: string; title: string; icon: React.ReactNode }[] = [
  { id: 'vertical', label: 'Vertical', title: 'Stages stacked top to bottom (1)', icon: <ArrowDown size={14} aria-hidden /> },
  { id: 'horizontal', label: 'Horizontal', title: 'Stages side by side, left to right (2)', icon: <ArrowRight size={14} aria-hidden /> },
  { id: 'native', label: 'Authored', title: 'The original n8n canvas positions (3)', icon: <LayoutGrid size={14} aria-hidden /> },
  { id: 'free', label: 'Free', title: 'Drag any node anywhere, wires follow (4)', icon: <Move size={14} aria-hidden /> },
]

const Sep = () => <span className="w-px h-6 shrink-0" style={{ background: 'var(--hair)' }} aria-hidden />

export const ControlsBar: React.FC<ControlsBarProps> = (p) => (
  <div
    className="panel panel--pop absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 p-1.5 overflow-x-auto no-scrollbar"
    style={{ bottom: 'calc(12px + env(safe-area-inset-bottom))', maxWidth: 'calc(100% - 16px)' }}
    role="toolbar"
    aria-label="Canvas controls"
  >
    <button className="btn btn--signal shrink-0" onClick={p.onToggleFlow} aria-pressed={p.flowOpen} title="Open the flow simulator (F)">
      <Play size={13} aria-hidden /> Flow
    </button>
    <Sep />
    <div className="seg shrink-0" role="group" aria-label="View">
      {MODES.map((m) => (
        <button key={m.id} aria-pressed={p.layoutMode === m.id} onClick={() => p.onChangeLayoutMode(m.id)} title={m.title}>
          {m.icon}
          <span className="hidden sm:inline">{m.label}</span>
          <span className="sm:hidden">{m.label.slice(0, 4)}</span>
        </button>
      ))}
    </div>
    <Sep />
    <button className="btn btn--icon shrink-0" onClick={p.onZoomIn} aria-label="Zoom in" title="Zoom in">
      <ZoomIn size={15} aria-hidden />
    </button>
    <button className="btn btn--icon shrink-0" onClick={p.onZoomOut} aria-label="Zoom out" title="Zoom out">
      <ZoomOut size={15} aria-hidden />
    </button>
    <button className="btn btn--icon shrink-0" onClick={p.onFitView} aria-label="Fit everything in view" title="Fit everything in view">
      <Maximize2 size={15} aria-hidden />
    </button>
    <Sep />
    <button className="btn shrink-0" aria-pressed={p.live} onClick={p.onToggleLive} title="Animate data flowing along the wires">
      <Activity size={14} aria-hidden /> <span className="hidden md:inline">Live</span>
    </button>
    <button className="btn shrink-0" aria-pressed={p.showAux} onClick={p.onToggleAux} title="Show retry loops and the shared evidence-tool wires (L)">
      <Cable size={14} aria-hidden /> <span className="hidden md:inline">Loops</span>
    </button>
    <button className="btn shrink-0" aria-pressed={p.resilience} onClick={p.onToggleResilience} title="Highlight steps with retries or error outputs (R)">
      <ShieldCheck size={14} aria-hidden /> <span className="hidden md:inline">Guards</span>
    </button>
    <button className="btn btn--icon shrink-0" aria-pressed={p.showMinimap} onClick={p.onToggleMinimap} aria-label="Toggle minimap" title="Minimap">
      <MapIcon size={15} aria-hidden />
    </button>
    <button className="btn btn--icon shrink-0" onClick={p.onResetLayout} aria-label="Reset view" title="Reset view, filters and selection">
      <RotateCcw size={15} aria-hidden />
    </button>
  </div>
)
