/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * One node component for every kind. The outline, the readout and the sockets are chosen from the
 * real node, so an agent looks like a module with three sockets, a database like a store, a
 * decision like a gate. State is expressed through data attributes and styled in CSS.
 */

import React, { memo } from 'react'
import { Handle, NodeToolbar, Position, useStore } from '@xyflow/react'
import { Play, Check, X, Hourglass, LifeBuoy, RefreshCw, GitFork, ArrowLeftToLine, ArrowRightToLine, ArrowLeftRight } from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'
import { handleSpecs, handleStyle, type FlowDir } from '../../../utils/nodeGeometry'
import { nodeFacts } from '../../../utils/nodeFacts'
import { decor, outline, shapeKind } from '../../../utils/nodeShapes'
import { nodeCode, socketsOf } from '../../../utils/graphData'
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

const KIND: Record<string, string> = {
  webhook: 'Webhook',
  code: 'JS code',
  postgres: 'PostgreSQL',
  httpRequest: 'HTTP call',
  if: 'If',
  switch: 'Switch',
  gmail: 'Gmail',
  wait: 'Wait / form',
  respondToWebhook: 'Respond',
  stopAndError: 'Stop + error',
  errorTrigger: 'Error trigger',
  toolCode: 'Agent tool',
  memoryPostgresChat: 'Chat memory',
  lmChatGoogleGemini: 'LLM / Gemini',
  lmChatOpenRouter: 'LLM / OpenRouter',
  agent: 'Agent',
}

const STATE: Record<string, { label: string; icon: React.ReactNode }> = {
  active: { label: 'Running', icon: null },
  done: { label: 'Done', icon: <Check size={10} aria-hidden /> },
  failed: { label: 'Failed', icon: <X size={10} aria-hidden /> },
  recovered: { label: 'Fallback', icon: <LifeBuoy size={10} aria-hidden /> },
  waiting: { label: 'Waiting', icon: <Hourglass size={10} aria-hidden /> },
  used: { label: 'In use', icon: null },
}

const short = (s?: string, n = 16) => (!s ? '' : s.length > n ? s.slice(0, n - 1) + '…' : s)

function accentClass(raw: WorkflowNode): string {
  if (raw._meta.category === 'agent') return `acc-a${(raw._meta.agentId || 'A0').replace(/\D/g, '') || 0}`
  return `acc-${raw._meta.category}`
}

export const TechNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => {
  const { raw, width: w, height: h, flowDir } = data
  const cat = raw._meta.category
  const specs = handleSpecs(cat, flowDir)
  const kind = shapeKind(cat, raw.type)
  const facts = nodeFacts(raw)
  const t = raw.type.split('.').pop() || ''
  const isAgent = cat === 'agent'
  const isFallback = isAgent && raw.name.toLowerCase().startsWith('fallback')
  const st = data.flow ? STATE[data.flow] : undefined
  const running = data.flow === 'active' || data.flow === 'waiting'

  const agentId = raw._meta.agentId || ''
  const code = isAgent ? (isFallback ? `FB${agentId.replace(/\D/g, '')}` : agentId) : nodeCode(raw.id)
  const title = isAgent
    ? isFallback
      ? `Fallback agent ${agentId.replace(/\D/g, '')}`
      : raw.name.replace(/^Agent \d+:\s*/, '')
    : raw.name.replace(/^(IF|Switch|Postgres|FastAPI|Gmail|Wait|Webhook|Respond|Tool|Stop and Error):\s*/, '')
  const kindLabel = isAgent ? (isFallback ? 'Fallback agent' : 'Agent') : KIND[t] || t

  const sk = isAgent ? socketsOf(raw.id) : null
  const modelName = sk?.model ? nodeFacts(sk.model).lines[0] : ''

  const maxLines = h >= 124 ? 3 : 2
  const lines = isAgent ? [] : facts.lines.slice(0, kind === 'decision' && t === 'switch' ? 4 : maxLines)

  return (
    <div
      className={`nd ${accentClass(raw)}`}
      style={{ width: w, height: h, ['--step-ms' as string]: `${data.stepMs ?? 1800}ms` }}
      data-selected={data.selected ? 'true' : undefined}
      data-trace={data.trace ?? undefined}
      data-trace-off={data.traceOn && !data.trace && !data.selected ? 'true' : undefined}
      data-dim={data.dimmed ? 'true' : undefined}
      data-flow={data.flow}
      data-gate={kind === 'gate' ? 'true' : undefined}
      aria-label={`${raw.name}. ${raw._meta.stage.shortName}`}
    >
      <NodeActions id={raw.id} visible={!!data.selected} />

      <svg className="nd__shape" viewBox={`0 0 ${w} ${h}`} aria-hidden>
        <path className="nd__halo" d={outline(kind, w, h)} />
        <path className="nd__fill" d={outline(kind, w, h)} />
        {decor(kind, w, h).map((d, i) => (
          <path key={i} className="nd__decor" d={d} />
        ))}
        <path className="nd__line" d={outline(kind, w, h)} />
        {kind !== 'module' && kind !== 'script' && <rect x={0} y={0} width={0} height={0} />}
      </svg>

      {specs.map((s) => (
        <Handle
          key={`${s.type}-${s.id}`}
          type={s.type}
          id={s.id}
          position={s.position}
          style={handleStyle(s)}
          className={`hd hd--${s.id}`}
          isConnectable={false}
        />
      ))}

      {specs
        .filter((s) => s.type === 'source' && s.label)
        .map((s) => (
          <span
            key={`l-${s.id}`}
            className="nd-port"
            style={
              flowDir === 'LR'
                ? { right: kind === 'decision' ? 16 : 11, top: `${s.at * 100}%`, transform: 'translateY(-50%)' }
                : { bottom: 8, left: `${s.at * 100}%`, transform: 'translateX(-50%)' }
            }
          >
            {s.label}
          </span>
        ))}

      <div className="nd__body" style={{ paddingLeft: kind === 'script' ? 38 : kind === 'module' ? 22 : kind === 'entry' ? 24 : 14, paddingRight: kind === 'call' ? 24 : kind === 'decision' ? 34 : 16 }}>
        <div className="nd__head">
          <div className="flex items-center gap-2 min-w-0">
            <span className="nd__id">{code}</span>
            <span className="nd__kind">{kindLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {st && (
              <span className="nd__state" data-s={data.flow}>
                {st.icon}
                {st.label}
                {(data.flowVisits ?? 0) > 1 ? ` x${data.flowVisits}` : ''}
              </span>
            )}
            {!st && (facts.retry || facts.errorOut) && (
              <span className="nd__glyphs">
                {facts.retry ? (
                  <span title={`Retries up to ${facts.retry} times`}>
                    <RefreshCw size={11} aria-label={`Retries up to ${facts.retry} times`} />
                  </span>
                ) : null}
                {facts.errorOut ? (
                  <span title="Has an error output">
                    <GitFork size={11} aria-label="Has an error output" />
                  </span>
                ) : null}
              </span>
            )}
          </div>
        </div>

        <div className="nd__title" title={raw.name}>
          {title}
        </div>

        {lines.map((l, i) => (
          <div key={i} className={`nd__code ${i > 0 && kind !== 'decision' ? 'nd__code--dim' : ''}`} title={l}>
            {kind === 'script' ? <span style={{ color: 'var(--ink-3)', marginRight: 6 }}>{i + 1}</span> : null}
            {l}
          </div>
        ))}

        {isAgent && sk && (
          <div className="nd__slots">
            <div className="nd__slot" data-on={data.flow === 'active' || data.flow === 'recovered' ? 'true' : undefined}>
              model
              <b title={modelName}>{short(modelName.replace(/^.*\//, ''), 14) || '-'}</b>
            </div>
            <div className="nd__slot">
              memory
              <b>{sk.memory ? `${nodeFacts(sk.memory).meta[0]?.v ?? 'scoped'}` : 'none'}</b>
            </div>
            <div className="nd__slot">
              tools
              <b>{sk.tools.length ? `${sk.tools.length} attached` : 'none'}</b>
            </div>
          </div>
        )}

        {!isAgent && facts.meta.length > 0 && lines.length < 3 && (
          <div className="nd__meta">
            {facts.meta.slice(0, 2).map((m) => (
              <span key={m.k}>
                {m.k} <b>{m.v}</b>
              </span>
            ))}
          </div>
        )}
      </div>

      {running && (
        <div className="nd__bar" aria-hidden>
          <i key={`${data.flow}-${data.flowVisits}`} />
        </div>
      )}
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
        className="panel panel--pop nodrag nopan"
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
