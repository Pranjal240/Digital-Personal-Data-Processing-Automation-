/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React from 'react'
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  ArrowRight,
  ArrowDown,
  Map as MapIcon,
  Move,
  LayoutGrid,
  Play,
  Cable,
} from 'lucide-react'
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
  flowOpen: boolean
  onToggleFlow: () => void
}

const MODES: { id: LayoutMode; label: string; short: string; title: string; icon: React.ReactNode }[] = [
  { id: 'vertical', label: 'Vertical', short: 'Vertical', title: 'Stages stacked top to bottom, steps run left to right', icon: <ArrowDown size={14} aria-hidden /> },
  { id: 'horizontal', label: 'Horizontal', short: 'Horizontal', title: 'Stages side by side left to right, steps run top to bottom', icon: <ArrowRight size={14} aria-hidden /> },
  { id: 'native', label: 'Authored', short: 'Authored', title: 'The original n8n canvas positions', icon: <LayoutGrid size={14} aria-hidden /> },
  { id: 'free', label: 'Free', short: 'Free', title: 'Drag any node anywhere. Wires follow.', icon: <Move size={14} aria-hidden /> },
]

export const ControlsBar: React.FC<ControlsBarProps> = ({
  onZoomIn,
  onZoomOut,
  onFitView,
  onResetLayout,
  layoutMode,
  onChangeLayoutMode,
  showMinimap,
  onToggleMinimap,
  showAux,
  onToggleAux,
  flowOpen,
  onToggleFlow,
}) => {
  return (
    <div
      className="wf-panel absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 p-1.5 rounded-xl overflow-x-auto no-scrollbar"
      style={{ bottom: 12, maxWidth: 'calc(100% - 16px)' }}
      role="toolbar"
      aria-label="Canvas controls"
    >
      <button className="wf-btn wf-btn--primary shrink-0" onClick={onToggleFlow} aria-pressed={flowOpen} title="Open the flow simulator">
        <Play size={14} aria-hidden /> Flow
      </button>

      <span className="w-px h-6 shrink-0" style={{ background: 'var(--border)' }} aria-hidden />

      <div className="wf-seg shrink-0" role="group" aria-label="View">
        {MODES.map((m) => (
          <button key={m.id} aria-pressed={layoutMode === m.id} onClick={() => onChangeLayoutMode(m.id)} title={m.title}>
            {m.icon}
            <span className="hidden sm:inline">{m.label}</span>
            <span className="sm:hidden">{m.short}</span>
          </button>
        ))}
      </div>

      <span className="w-px h-6 shrink-0" style={{ background: 'var(--border)' }} aria-hidden />

      <button className="wf-btn wf-btn--icon shrink-0" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">
        <ZoomIn size={16} aria-hidden />
      </button>
      <button className="wf-btn wf-btn--icon shrink-0" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out">
        <ZoomOut size={16} aria-hidden />
      </button>
      <button className="wf-btn wf-btn--icon shrink-0" onClick={onFitView} aria-label="Fit everything in view" title="Fit everything in view">
        <Maximize2 size={16} aria-hidden />
      </button>

      <span className="w-px h-6 shrink-0" style={{ background: 'var(--border)' }} aria-hidden />

      <button
        className="wf-btn shrink-0"
        aria-pressed={showAux}
        onClick={onToggleAux}
        title="Show retry loops and the shared evidence-tool wires"
      >
        <Cable size={14} aria-hidden /> <span className="hidden md:inline">Loops &amp; shared</span>
        <span className="md:hidden">Loops</span>
      </button>
      <button className="wf-btn wf-btn--icon shrink-0" aria-pressed={showMinimap} onClick={onToggleMinimap} aria-label="Toggle minimap" title="Minimap">
        <MapIcon size={16} aria-hidden />
      </button>
      <button className="wf-btn shrink-0" onClick={onResetLayout} title="Reset view, filters and selection">
        <RotateCcw size={14} aria-hidden /> <span className="hidden sm:inline">Reset</span>
      </button>
    </div>
  )
}
