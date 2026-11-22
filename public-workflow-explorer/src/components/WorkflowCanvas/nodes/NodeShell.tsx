/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * One flat card used by every node kind. State is expressed with data attributes so the
 * look lives in CSS and nothing moves: only colour, ring and opacity change (150 ms).
 */

import React from 'react'
import { Handle, NodeToolbar, Position, useStore } from '@xyflow/react'
import { ArrowLeftToLine, ArrowRightToLine, ArrowLeftRight, Play, Check, X, Hourglass, LifeBuoy, Loader } from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'
import { handleSpecs, handleStyle, type FlowDir } from '../../../utils/nodeGeometry'
import { useWorkflowActions } from '../WorkflowActionsContext'

export interface WfNodeData {
  raw: WorkflowNode
  width: number
  height: number
  flowDir: FlowDir
  selected?: boolean
  trace?: 'self' | 'up' | 'down' | 'attached' | null
  traceOn?: boolean
  dimmed?: boolean
  flow?: 'idle' | 'active' | 'done' | 'failed' | 'recovered' | 'waiting' | 'used'
  flowVisits?: number
  flowOn?: boolean
  stepMs?: number
}

interface ShellProps {
  data: WfNodeData
  accentClass: string
  badge: string
  icon: React.ReactNode
  subtitle?: string
  footer?: React.ReactNode
  /** Reserve room for branch labels. */
  titleClass?: string
}

const CHIP: Record<string, { label: string; cls: string; icon: React.ReactNode } | undefined> = {
  active: { label: 'Running', cls: 'wf-chip--active', icon: <Loader size={10} aria-hidden /> },
  done: { label: 'Done', cls: 'wf-chip--done', icon: <Check size={10} aria-hidden /> },
  failed: { label: 'Failed', cls: 'wf-chip--failed', icon: <X size={10} aria-hidden /> },
  recovered: { label: 'Fallback', cls: 'wf-chip--recovered', icon: <LifeBuoy size={10} aria-hidden /> },
  waiting: { label: 'Waiting', cls: 'wf-chip--waiting', icon: <Hourglass size={10} aria-hidden /> },
  used: { label: 'In use', cls: 'wf-chip--used', icon: null },
}

export const NodeShell: React.FC<ShellProps> = ({ data, accentClass, badge, icon, subtitle, footer }) => {
  const { raw, width, height, flowDir } = data
  const specs = handleSpecs(raw._meta.category, flowDir)
  const chip = data.flow ? CHIP[data.flow] : undefined
  const running = data.flow === 'active' || data.flow === 'waiting'

  return (
    <div
      className={`wf-node ${accentClass}`}
      style={{ width, height, ['--step-ms' as string]: `${data.stepMs ?? 1800}ms` }}
      data-selected={data.selected ? 'true' : undefined}
      data-trace={data.trace ?? undefined}
      data-trace-off={data.traceOn && !data.trace && !data.selected ? 'true' : undefined}
      data-dim={data.dimmed ? 'true' : undefined}
      data-flow={data.flow}
      aria-label={`${raw.name}. ${raw._meta.stage.shortName}`}
    >
      <NodeActions id={raw.id} visible={!!data.selected} />

      {specs.map((s) => (
        <Handle
          key={`${s.type}-${s.id}`}
          type={s.type}
          id={s.id}
          position={s.position}
          style={handleStyle(s)}
          className={`wf-handle wf-handle--${s.id}`}
          isConnectable={false}
        />
      ))}

      {specs
        .filter((s) => s.type === 'source' && s.label)
        .map((s) => (
          <span
            key={`l-${s.id}`}
            className="wf-port-label"
            style={
              flowDir === 'LR'
                ? { right: 9, top: `${s.at * 100}%`, transform: 'translateY(-50%)' }
                : { bottom: 7, left: `${s.at * 100}%`, transform: 'translateX(-50%)' }
            }
          >
            {s.label}
          </span>
        ))}

      <div style={{ padding: '9px 12px 9px 10px', height: '100%', display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
        <div className="flex items-center justify-between gap-2" style={{ minHeight: 20 }}>
          <div className="flex items-center gap-1.5 min-w-0">
            <span style={{ color: 'var(--accent)', display: 'inline-flex' }} aria-hidden>
              {icon}
            </span>
            <span className="wf-badge truncate">{badge}</span>
          </div>
          {chip && (
            <span className={`wf-node__chip ${chip.cls}`}>
              {chip.icon}
              {chip.label}
              {(data.flowVisits ?? 0) > 1 ? ` x${data.flowVisits}` : ''}
            </span>
          )}
        </div>

        <div
          className="font-semibold"
          style={{
            fontSize: 13,
            lineHeight: 1.25,
            color: 'var(--text)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            paddingRight: flowDir === 'LR' && specs.some((s) => s.label) ? 30 : 0,
          }}
          title={raw.name}
        >
          {raw.name}
        </div>

        {subtitle && (
          <div className="wf-sub truncate" title={subtitle}>
            {subtitle}
          </div>
        )}
        {footer && <div style={{ marginTop: 'auto' }}>{footer}</div>}
      </div>

      {running && (
        <div className="wf-node__bar" aria-hidden>
          <i key={`${data.flow}-${data.flowVisits}`} />
        </div>
      )}
    </div>
  )
}

/** Floating action row above the selected node: trace direction and run-from-here. */
const NodeActions: React.FC<{ id: string; visible: boolean }> = ({ id, visible }) => {
  const { traceMode, setTraceMode, runFromNode } = useWorkflowActions()
  const zoom = useStore((s) => s.transform[2])
  const k = Math.min(2.2, Math.max(1, 0.9 / zoom))

  return (
    <NodeToolbar isVisible={visible} position={Position.Top} offset={10 + 10 * k}>
      <div
        className="wf-panel nodrag nopan"
        style={{
          display: 'flex',
          gap: 4,
          padding: 4,
          borderRadius: 10,
          transform: `scale(${k})`,
          transformOrigin: 'bottom center',
        }}
        role="toolbar"
        aria-label="Path actions"
      >
        <div className="wf-seg" role="group" aria-label="Show path">
          <button aria-pressed={traceMode === 'up'} onClick={() => setTraceMode('up')} title="Show what comes before">
            <ArrowLeftToLine size={14} aria-hidden /> Before
          </button>
          <button aria-pressed={traceMode === 'both'} onClick={() => setTraceMode('both')} title="Show before and after">
            <ArrowLeftRight size={14} aria-hidden /> Both
          </button>
          <button aria-pressed={traceMode === 'down'} onClick={() => setTraceMode('down')} title="Show what happens next">
            After <ArrowRightToLine size={14} aria-hidden />
          </button>
        </div>
        <button className="wf-btn wf-btn--primary wf-btn--sm" onClick={() => runFromNode(id)} title="Play the workflow from this step">
          <Play size={13} aria-hidden /> Run from here
        </button>
      </div>
    </NodeToolbar>
  )
}
