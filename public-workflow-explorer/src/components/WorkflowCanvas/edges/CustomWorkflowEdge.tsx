/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Flat wires. Colour says what the wire is (main, error, model, tool, memory), the state says what
 * it is doing right now (traced, running, done, failed, fallback). Running wires carry a dash
 * conveyor and a token that travels along the real path.
 */

import React, { memo } from 'react'
import { EdgeLabelRenderer, getBezierPath, getSmoothStepPath, Position, type EdgeProps } from '@xyflow/react'
import type { WorkflowEdgeData } from '../../../utils/graphData'

interface EdgeExtra extends WorkflowEdgeData {
  trace?: 'up' | 'down' | 'attached' | 'loop' | null
  traceOn?: boolean
  flow?: 'active' | 'done' | 'failed' | 'recovered'
  flowOn?: boolean
  stepMs?: number
  dir?: 'LR' | 'TB'
}

type Pt = [number, number]

function roundedPolyline(pts: Pt[], r = 12): { d: string; mid: Pt } {
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]
    const [cx, cy] = pts[i]
    const [nx, ny] = pts[i + 1]
    const l1 = Math.hypot(cx - px, cy - py)
    const l2 = Math.hypot(nx - cx, ny - cy)
    const rr = Math.min(r, l1 / 2, l2 / 2)
    const ax = cx - ((cx - px) / (l1 || 1)) * rr
    const ay = cy - ((cy - py) / (l1 || 1)) * rr
    const bx = cx + ((nx - cx) / (l2 || 1)) * rr
    const by = cy + ((ny - cy) / (l2 || 1)) * rr
    d += ` L ${ax} ${ay} Q ${cx} ${cy} ${bx} ${by}`
  }
  const last = pts[pts.length - 1]
  d += ` L ${last[0]} ${last[1]}`

  // midpoint along the polyline
  let total = 0
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  let acc = 0
  let mid: Pt = pts[0]
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (acc + seg >= total / 2) {
      const t = (total / 2 - acc) / (seg || 1)
      mid = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]
      break
    }
    acc += seg
  }
  return { d, mid }
}

function arrowPoints(x: number, y: number, pos: Position): string {
  const L = 9
  const W = 5
  switch (pos) {
    case Position.Left:
      return `${x},${y} ${x - L},${y - W} ${x - L},${y + W}`
    case Position.Right:
      return `${x},${y} ${x + L},${y - W} ${x + L},${y + W}`
    case Position.Top:
      return `${x},${y} ${x - W},${y - L} ${x + W},${y - L}`
    default:
      return `${x},${y} ${x - W},${y + L} ${x + W},${y + L}`
  }
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export const CustomWorkflowEdge: React.FC<EdgeProps> = memo(
  ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data }) => {
    const d = (data || {}) as unknown as EdgeExtra
    const kind = d.kind || 'main'
    const conn = d.connectionType || 'main'
    const isFallbackWire = conn === 'main' && d.label === 'error'

    // ---- geometry -------------------------------------------------------------------------
    let path: string
    let labelX: number
    let labelY: number

    if (d.kind === 'stage-link' && typeof d.lane === 'number') {
      const pts: Pt[] =
        d.laneAxis === 'y'
          ? [
              [sourceX, sourceY],
              [sourceX + 30, sourceY],
              [sourceX + 30, d.lane],
              [targetX - 30, d.lane],
              [targetX - 30, targetY],
              [targetX, targetY],
            ]
          : [
              [sourceX, sourceY],
              [sourceX, sourceY + 30],
              [d.lane, sourceY + 30],
              [d.lane, targetY - 30],
              [targetX, targetY - 30],
              [targetX, targetY],
            ]
      const r = roundedPolyline(pts)
      path = r.d
      labelX = r.mid[0]
      labelY = r.mid[1]
    } else if (conn !== 'main' || kind === 'loop' || kind === 'shared') {
      const [p, lx, ly] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, curvature: 0.35 })
      path = p
      labelX = lx
      labelY = ly
    } else {
      const [p, lx, ly] = getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        borderRadius: 12,
        offset: 22,
      })
      path = p
      labelX = lx
      labelY = ly
    }

    // ---- style ----------------------------------------------------------------------------
    let color = 'var(--edge)'
    let width = 2
    let dash: string | undefined
    let opacity = 1

    if (conn === 'ai_languageModel') {
      color = 'var(--edge-model)'
      dash = '6 4'
      width = 1.75
    } else if (conn === 'ai_tool') {
      color = 'var(--edge-tool)'
      dash = '2 4'
      width = 1.75
    } else if (conn === 'ai_memory') {
      color = 'var(--edge-memory)'
      dash = '6 4'
      width = 1.75
    } else if (isFallbackWire) {
      color = 'var(--warn)'
      dash = '6 4'
      width = 1.9
    } else if (kind === 'loop') {
      color = 'var(--warn)'
      dash = '8 5'
      width = 2
    } else if (kind === 'stage-link') {
      width = 2.4
    }

    if (d.trace === 'up') {
      color = 'var(--trace-up)'
      width = 3.2
      dash = undefined
    } else if (d.trace === 'down') {
      color = 'var(--trace-down)'
      width = 3.2
      dash = undefined
    } else if (d.trace === 'attached') {
      width = 2.6
    } else if (d.trace === 'loop') {
      width = 2.6
    } else if (d.traceOn) {
      opacity = 0.14
    }

    const fs = d.flow
    let march = false
    if (fs === 'active') {
      color = 'var(--running)'
      width = 3.4
      dash = undefined
      march = true
      opacity = 1
    } else if (fs === 'done') {
      color = 'var(--ok)'
      width = 2.8
      dash = undefined
      opacity = 1
    } else if (fs === 'failed') {
      color = 'var(--fail)'
      width = 3
      opacity = 1
    } else if (fs === 'recovered') {
      color = 'var(--warn)'
      width = 3
      dash = undefined
      opacity = 1
    } else if (d.flowOn) {
      opacity = Math.min(opacity, 0.22)
    }

    const showToken = fs === 'active' && !prefersReducedMotion()
    const tokenMs = Math.max(350, Math.round((d.stepMs ?? 1800) * 0.7))
    const label = kind === 'loop' ? d.label : undefined

    return (
      <>
        <path
          id={id}
          d={path}
          className={`wf-edge ${march ? 'wf-edge--march' : ''}`}
          style={{ stroke: color, strokeWidth: width, strokeDasharray: march ? undefined : dash, opacity }}
        />
        {conn === 'main' && (
          <polygon className="wf-edge-arrow" points={arrowPoints(targetX, targetY, targetPosition)} style={{ fill: color, opacity }} />
        )}
        {showToken && (
          <circle r={6} style={{ fill: 'var(--running)', stroke: 'var(--surface)', strokeWidth: 2 }}>
            <animateMotion dur={`${tokenMs}ms`} path={path} fill="freeze" repeatCount="1" calcMode="linear" />
          </circle>
        )}
        {label && opacity > 0.3 && (
          <EdgeLabelRenderer>
            <span
              className="wf-edge-label"
              style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, color: fs ? color : undefined }}
            >
              {label}
            </span>
          </EdgeLabelRenderer>
        )}
      </>
    )
  }
)
CustomWorkflowEdge.displayName = 'CustomWorkflowEdge'
