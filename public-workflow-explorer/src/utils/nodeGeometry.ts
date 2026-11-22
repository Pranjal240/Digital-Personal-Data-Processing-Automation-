/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Single source of truth for node sizes and handle positions.
 * Layout, node components and the pre-seeded React Flow handle bounds all read
 * from here, so edges always land exactly on a handle in every view.
 */

import type { CSSProperties } from 'react'
import { Position } from '@xyflow/react'
import type { NodeCategory } from '../types/workflow'

/** LR = left-to-right inside a stage, TB = top-to-bottom inside a stage. */
export type FlowDir = 'LR' | 'TB'

export const NODE_SIZE: Record<string, { w: number; h: number }> = {
  agent: { w: 320, h: 176 },
  model: { w: 250, h: 104 },
  tool: { w: 260, h: 104 },
  memory: { w: 240, h: 104 },
  condition: { w: 280, h: 124 },
  router: { w: 280, h: 150 },
  generic: { w: 280, h: 124 },
}

export function sizeFor(category: NodeCategory): { w: number; h: number } {
  if (category === 'agent') return NODE_SIZE.agent
  if (category === 'model') return NODE_SIZE.model
  if (category === 'tool') return NODE_SIZE.tool
  if (category === 'memory') return NODE_SIZE.memory
  if (category === 'condition') return NODE_SIZE.condition
  if (category === 'router') return NODE_SIZE.router
  return NODE_SIZE.generic
}

export interface HandleSpec {
  id: string
  type: 'source' | 'target'
  position: Position
  /** 0..1 along the side the handle sits on. */
  at: number
  /** Short label shown on the node for branching outputs. */
  label?: string
}

const AI_TARGET_AT: Record<string, number> = {
  ai_languageModel: 0.22,
  ai_memory: 0.5,
  ai_tool: 0.78,
}

export function handleSpecs(category: NodeCategory, dir: FlowDir): HandleSpec[] {
  const inPos = dir === 'LR' ? Position.Left : Position.Top
  const outPos = dir === 'LR' ? Position.Right : Position.Bottom
  const attachTarget = dir === 'LR' ? Position.Bottom : Position.Right
  const attachSource = dir === 'LR' ? Position.Top : Position.Left

  switch (category) {
    case 'agent':
      return [
        { id: 'main', type: 'target', position: inPos, at: 0.5 },
        { id: 'main', type: 'source', position: outPos, at: 0.36, label: 'ok' },
        { id: 'fallback', type: 'source', position: outPos, at: 0.72, label: 'error' },
        { id: 'ai_languageModel', type: 'target', position: attachTarget, at: AI_TARGET_AT.ai_languageModel },
        { id: 'ai_memory', type: 'target', position: attachTarget, at: AI_TARGET_AT.ai_memory },
        { id: 'ai_tool', type: 'target', position: attachTarget, at: AI_TARGET_AT.ai_tool },
      ]
    case 'model':
      return [{ id: 'ai_languageModel', type: 'source', position: attachSource, at: 0.5 }]
    case 'tool':
      return [{ id: 'ai_tool', type: 'source', position: attachSource, at: 0.5 }]
    case 'memory':
      return [{ id: 'ai_memory', type: 'source', position: attachSource, at: 0.5 }]
    case 'condition':
      return [
        { id: 'main', type: 'target', position: inPos, at: 0.5 },
        { id: 'true', type: 'source', position: outPos, at: 0.3, label: 'true' },
        { id: 'false', type: 'source', position: outPos, at: 0.7, label: 'false' },
      ]
    case 'router':
      return [
        { id: 'main', type: 'target', position: inPos, at: 0.5 },
        { id: 'route-0', type: 'source', position: outPos, at: 0.16, label: 'A3' },
        { id: 'route-1', type: 'source', position: outPos, at: 0.39, label: 'A4' },
        { id: 'route-2', type: 'source', position: outPos, at: 0.62, label: 'A5' },
        { id: 'route-3', type: 'source', position: outPos, at: 0.85, label: 'A6' },
      ]
    case 'trigger':
      return [{ id: 'main', type: 'source', position: outPos, at: 0.5 }]
    case 'stop':
    case 'webhookResponse':
      return [{ id: 'main', type: 'target', position: inPos, at: 0.5 }]
    case 'stickyNote':
      return []
    default:
      return [
        { id: 'main', type: 'target', position: inPos, at: 0.5 },
        { id: 'main', type: 'source', position: outPos, at: 0.5 },
      ]
  }
}

/** CSS offset (percent string) of a handle along its side. */
export function handleStyle(spec: HandleSpec): CSSProperties {
  const pct = `${spec.at * 100}%`
  return spec.position === Position.Left || spec.position === Position.Right
    ? { top: pct }
    : { left: pct }
}

/** Absolute handle bounds React Flow needs to draw edges before first measure. */
export function seededHandles(category: NodeCategory, dir: FlowDir, w: number, h: number) {
  return handleSpecs(category, dir).map((s) => {
    const x =
      s.position === Position.Left ? 0 : s.position === Position.Right ? w : s.at * w
    const y =
      s.position === Position.Top ? 0 : s.position === Position.Bottom ? h : s.at * h
    return {
      id: s.id,
      type: s.type,
      position: s.position,
      x,
      y,
      width: 8,
      height: 8,
    }
  })
}

export function isAttachment(category: NodeCategory): boolean {
  return category === 'model' || category === 'tool' || category === 'memory'
}
