/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * n8n-style nodes: an icon tile with the name underneath, a wide agent card with three sockets,
 * and round icons for models, memory and tools. State is expressed with data attributes and styled
 * in CSS, so nothing moves: only colour, ring and opacity change.
 */

import React, { memo } from 'react'
import { Handle, NodeToolbar, Position, useStore } from '@xyflow/react'
import { Play, Check, X, Hourglass, LifeBuoy, RefreshCw, GitFork, ArrowLeftToLine, ArrowRightToLine, ArrowLeftRight, Bot } from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'
import { handleSpecs, handleStyle, shapeClass, tileSize, tileOffset, LABEL_W, LABEL_GAP, type FlowDir } from '../../../utils/nodeGeometry'
import { nodeFacts } from '../../../utils/nodeFacts'
import { socketsOf } from '../../../utils/graphData'
import { useWorkflowActions } from '../WorkflowActionsContext'
import { AGENT_BADGE, FALLBACK_BADGE, iconFor } from './NodeIcons'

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

const KIND: Record<string, string> = {
  webhook: 'Webhook',
  code: 'Code',
  postgres: 'Postgres',
  httpRequest: 'HTTP Request',
  if: 'If',
  switch: 'Switch',
  gmail: 'Gmail',
  wait: 'Wait',
  respondToWebhook: 'Respond to Webhook',
  stopAndError: 'Stop and Error',
  errorTrigger: 'Error Trigger',
  toolCode: 'Code Tool',
  memoryPostgresChat: 'Postgres Chat Memory',
  lmChatGoogleGemini: 'Google Gemini Chat Model',
  lmChatOpenRouter: 'OpenRouter Chat Model',
}

const STATE: Record<string, { label: string; icon: React.ReactNode }> = {
  active: { label: 'Running', icon: <Play size={9} aria-hidden fill="currentColor" /> },
  done: { label: 'Done', icon: <Check size={11} aria-hidden strokeWidth={3} /> },
  failed: { label: 'Failed', icon: <X size={11} aria-hidden strokeWidth={3} /> },
  recovered: { label: 'Fallback', icon: <LifeBuoy size={11} aria-hidden strokeWidth={2.5} /> },
  waiting: { label: 'Waiting', icon: <Hourglass size={10} aria-hidden strokeWidth={2.5} /> },
  used: { label: 'In use', icon: null },
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

function accentClass(raw: WorkflowNode): string {
  if (raw._meta.category === 'agent') return `acc-a${(raw._meta.agentId || 'A0').replace(/\D/g, '') || 0}`
  return `acc-${raw._meta.category}`
}

/** The one line of detail under a node name. */
function detail(raw: WorkflowNode, facts: ReturnType<typeof nodeFacts>): string {
  const t = raw.type.split('.').pop() || ''
  if (t === 'code') return `${facts.loc ?? 0} lines of JS`
  if (t === 'postgres') return facts.meta.find((m) => m.k === 'tbl')?.v ?? 'SQL query'
  if (t === 'switch') return `${facts.meta.find((m) => m.k === 'rules')?.v ?? ''} routes`
  if (t === 'wait') return 'resumes on form'
  if (t === 'gmail') return 'send email'
  return facts.lines[0] ?? ''
}

export const TechNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => {
  const { raw, width: w, height: h, flowDir } = data
  const cat = raw._meta.category
  const cls = shapeClass(cat)
  const specs = handleSpecs(cat, flowDir, w, h)
  const facts = nodeFacts(raw)
  const icon = iconFor(raw)
  const t = raw.type.split('.').pop() || ''
  const { tw, th } = tileSize(cat, flowDir)
  const off = tileOffset(cat, flowDir)
  // name under the tile in left-to-right views, beside it in top-to-bottom views
  const labelStyle: React.CSSProperties =
    flowDir === 'LR'
      ? { left: off.x + tw / 2 - LABEL_W / 2, top: th + LABEL_GAP, width: LABEL_W, textAlign: 'center' }
      : { left: tw + LABEL_GAP, top: th / 2 - 17, width: LABEL_W, textAlign: 'left' }
  const st = data.flow ? STATE[data.flow] : undefined
  const running = data.flow === 'active' || data.flow === 'waiting'
  const isTrigger = cat === 'trigger'

  const stateBadge = st && data.flow !== 'used' && (
    <span className="nd__badge" data-s={data.flow} title={st.label}>
      {st.icon}
      <span className="sr-only">{st.label}</span>
    </span>
  )
  const guards = !st && (facts.retry || facts.errorOut) && (
    <span className="nd__guards">
      {facts.retry ? <RefreshCw size={10} aria-label={`Retries up to ${facts.retry} times`} /> : null}
      {facts.errorOut ? <GitFork size={10} aria-label="Has an error output" /> : null}
    </span>
  )

  const handles = specs.map((s) => (
    <Handle
      key={`${s.type}-${s.id}`}
      type={s.type}
      id={s.id}
      position={s.position}
      style={handleStyle(s)}
      className={`hd hd--${s.id}${s.socket ? ' hd--socket' : ''}`}
      isConnectable={false}
    />
  ))

  const rootProps = {
    className: `nd ${accentClass(raw)}`,
    style: { width: w, height: h, ['--step-ms' as string]: `${data.stepMs ?? 1800}ms` } as React.CSSProperties,
    'data-shape': cls,
    'data-selected': data.selected ? 'true' : undefined,
    'data-trace': data.trace ?? undefined,
    'data-trace-off': data.traceOn && !data.trace && !data.selected ? 'true' : undefined,
    'data-dim': data.dimmed ? 'true' : undefined,
    'data-flow': data.flow,
    'aria-label': `${raw.name}. ${raw._meta.stage.shortName}`,
  }

  // ------------------------------------------------------------------ agent card -----------------
  if (cls === 'agent') {
    const isFallback = raw.name.toLowerCase().startsWith('fallback')
    const agentId = raw._meta.agentId || 'A0'
    const Badge = isFallback ? FALLBACK_BADGE : AGENT_BADGE[agentId] ?? Bot
    const sk = socketsOf(raw.id)
    const model = sk.model ? nodeFacts(sk.model).lines[0] : ''
    const title = isFallback ? `Fallback for ${agentId}` : raw.name.replace(/^Agent \d+:\s*/, '')

    return (
      <div {...rootProps} data-fallback={isFallback ? 'true' : undefined}>
        <NodeActions id={raw.id} visible={!!data.selected} />
        {handles}
        <div className="nd__card">
          <div className="nd__aicon" aria-hidden>
            <Bot size={30} strokeWidth={1.8} />
            <span className="nd__abadge">
              <Badge size={11} strokeWidth={2.4} />
            </span>
          </div>
          <div className="nd__atext">
            <div className="nd__tag">
              {isFallback ? 'Fallback agent' : 'AI Agent'} <b>{agentId}</b>
            </div>
            <div className="nd__atitle" title={raw.name}>
              {title}
            </div>
            <div className="nd__sub" title={model}>
              {clip(model.replace(/^.*\//, ''), 30) || 'no model'}
            </div>
          </div>
          {specs
            .filter((s) => s.socket)
            .map((s) => (
              <span
                key={s.id}
                className="nd__sock"
                style={
                  flowDir === 'LR'
                    ? { left: s.x, bottom: 9, transform: 'translateX(-50%)' }
                    : { right: 12, top: s.y, transform: 'translateY(-50%)' }
                }
              >
                {s.socket}
              </span>
            ))}
          {stateBadge}
          {guards}
          {running && (
            <div className="nd__bar" aria-hidden>
              <i key={`${data.flow}-${data.flowVisits}`} />
            </div>
          )}
        </div>
        {specs
          .filter((s) => s.type === 'source' && s.label)
          .map((s) => (
            <span
              key={`l-${s.id}`}
              className="nd-port"
              style={flowDir === 'LR' ? { left: w + 8, top: s.y - 15 } : { left: s.x + 8, top: h + 3 }}
            >
              {s.label}
            </span>
          ))}
      </div>
    )
  }

  // ------------------------------------------------------------------ round sub node -------------
  if (cls === 'sub') {
    const kindLabel = KIND[t] ?? 'Node'
    return (
      <div {...rootProps}>
        <NodeActions id={raw.id} visible={!!data.selected} />
        {handles}
        <div className="nd__tile nd__tile--round" style={{ left: off.x, top: off.y, width: 56, height: 56 }}>
          {icon.node(26)}
          {stateBadge}
          {running && (
            <div className="nd__bar" aria-hidden>
              <i key={`${data.flow}-${data.flowVisits}`} />
            </div>
          )}
        </div>
        <div className="nd__label" style={labelStyle}>
          <div className="nd__title" title={raw.name}>
            {kindLabel}
          </div>
          <div className="nd__sub" title={facts.lines[0]}>
            {clip(facts.lines[0] ?? '', 26)}
          </div>
        </div>
      </div>
    )
  }

  // ------------------------------------------------------------------ icon tile ------------------
  const title = raw.name.replace(/^(IF|Switch|Postgres|FastAPI|Gmail|Wait|Webhook|Respond|Stop and Error):\s*/, '')
  return (
    <div {...rootProps} data-trigger={isTrigger ? 'true' : undefined}>
      <NodeActions id={raw.id} visible={!!data.selected} />
      {handles}
      <div className="nd__tile" style={{ width: tw, height: th }}>
        {icon.node(cls === 'tile-tall' ? 34 : 30)}
        {stateBadge}
        {guards}
        {running && (
          <div className="nd__bar" aria-hidden>
            <i key={`${data.flow}-${data.flowVisits}`} />
          </div>
        )}
      </div>

      {specs
        .filter((s) => s.type === 'source' && s.label)
        .map((s) => (
          <span
            key={`l-${s.id}`}
            className="nd-port"
            style={flowDir === 'LR' ? { left: tw + 9, top: s.y - 15 } : { left: s.x + 8, top: th + 3 }}
          >
            {s.label}
          </span>
        ))}

      <div className="nd__label" style={labelStyle}>
        <div className="nd__title" title={raw.name}>
          {title}
        </div>
        <div className="nd__sub" title={KIND[t] ?? ''}>
          {clip(detail(raw, facts) || KIND[t] || '', 28)}
        </div>
      </div>
    </div>
  )
})
TechNode.displayName = 'TechNode'

/** Floating action row above the selected node. */
const NodeActions: React.FC<{ id: string; visible: boolean }> = ({ id, visible }) => {
  const { traceMode, setTraceMode, runFromNode } = useWorkflowActions()
  const zoom = useStore((s) => s.transform[2])
  const k = Math.min(1.6, Math.max(1, 0.8 / zoom))

  return (
    <NodeToolbar isVisible={visible} position={Position.Top} offset={10 + 10 * k}>
      <div
        className="panel panel--pop nodrag nopan max-sm:hidden"
        style={{ display: 'flex', gap: 6, padding: 5, transform: `scale(${k})`, transformOrigin: 'bottom center' }}
        role="toolbar"
        aria-label="Path actions"
      >
        <div className="seg" role="group" aria-label="Show path">
          <button aria-pressed={traceMode === 'up'} onClick={() => setTraceMode('up')} title="Show what comes before">
            <ArrowLeftToLine size={13} aria-hidden /> Before
          </button>
          <button aria-pressed={traceMode === 'both'} onClick={() => setTraceMode('both')} title="Show before and after">
            <ArrowLeftRight size={13} aria-hidden /> Both
          </button>
          <button aria-pressed={traceMode === 'down'} onClick={() => setTraceMode('down')} title="Show what happens next">
            After <ArrowRightToLine size={13} aria-hidden />
          </button>
        </div>
        <button className="btn btn--signal" onClick={() => runFromNode(id)} title="Play the workflow from this step">
          <Play size={12} aria-hidden /> Run from here
        </button>
      </div>
    </NodeToolbar>
  )
}
