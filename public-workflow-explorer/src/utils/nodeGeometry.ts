/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Single source of truth for node sizes and handle positions, in n8n canvas style.
 *  - Regular steps are a 64 px icon tile. In left-to-right views the name sits UNDER the tile
 *    (wires leave from the side). In top-to-bottom views the name sits BESIDE the tile
 *    (wires leave from the bottom), so a wire never runs through its own label.
 *  - Agents are a wide card with three sockets.
 *  - Models, memory and tools are round icons that hang from an agent.
 * Layout, node components and the pre-seeded React Flow handle bounds all read from here.
 */

import type { CSSProperties } from 'react'
import { Position } from '@xyflow/react'
import type { NodeCategory } from '../types/workflow'

/** LR = left-to-right inside a stage, TB = top-to-bottom inside a stage. */
export type FlowDir = 'LR' | 'TB'

export const TILE = 64
export const ROUND = 56
/** Room under a tile for the name and one line of detail. */
export const LABEL_H = 54
export const LABEL_W = 150
export const LABEL_GAP = 8

export type NodeShapeClass = 'tile' | 'tile-tall' | 'agent' | 'sub'

export function shapeClass(category: NodeCategory): NodeShapeClass {
  if (category === 'agent') return 'agent'
  if (category === 'model' || category === 'tool' || category === 'memory') return 'sub'
  if (category === 'router') return 'tile-tall'
  return 'tile'
}

/** Size of the drawn icon part (tile, round icon). Agents use their whole box. */
export function tileSize(category: NodeCategory, dir: FlowDir): { tw: number; th: number } {
  const cls = shapeClass(category)
  if (cls === 'sub') return { tw: ROUND, th: ROUND }
  if (cls === 'tile-tall') return dir === 'LR' ? { tw: TILE, th: 96 } : { tw: 120, th: TILE }
  return { tw: TILE, th: TILE }
}

/** Full node box including the label. */
export function sizeFor(category: NodeCategory, dir: FlowDir = 'LR'): { w: number; h: number } {
  const cls = shapeClass(category)
  if (cls === 'agent') return { w: 292, h: 112 }
  const { tw, th } = tileSize(category, dir)
  if (dir === 'TB') return { w: tw + LABEL_GAP + LABEL_W, h: th }
  // under the tile; round icons are centred in a box as wide as the label
  return { w: cls === 'sub' ? LABEL_W : tw, h: th + LABEL_GAP + LABEL_H }
}

/** Where the icon part sits inside the node box. */
export function tileOffset(category: NodeCategory, dir: FlowDir): { x: number; y: number } {
  const cls = shapeClass(category)
  if (cls === 'sub' && dir === 'LR') return { x: (LABEL_W - ROUND) / 2, y: 0 }
  return { x: 0, y: 0 }
}

export interface HandleSpec {
  id: string
  type: 'source' | 'target'
  position: Position
  /** Centre of the handle, in px from the node's top-left corner. */
  x: number
  y: number
  /** Short label for branching outputs. */
  label?: string
  /** Sockets on an agent are drawn as diamonds with a label inside the card. */
  socket?: string
}

export function handleSpecs(category: NodeCategory, dir: FlowDir, w: number, h: number): HandleSpec[] {
  const lr = dir === 'LR'
  const cls = shapeClass(category)
  const { tw, th } = tileSize(category, dir)
  const o = tileOffset(category, dir)

  if (cls === 'agent') {
    return lr
      ? [
          { id: 'main', type: 'target', position: Position.Left, x: 0, y: 44 },
          { id: 'main', type: 'source', position: Position.Right, x: w, y: 34, label: 'ok' },
          { id: 'fallback', type: 'source', position: Position.Right, x: w, y: 72, label: 'error' },
          { id: 'ai_languageModel', type: 'target', position: Position.Bottom, x: w * 0.2, y: h, socket: 'Model' },
          { id: 'ai_memory', type: 'target', position: Position.Bottom, x: w * 0.5, y: h, socket: 'Memory' },
          { id: 'ai_tool', type: 'target', position: Position.Bottom, x: w * 0.8, y: h, socket: 'Tools' },
        ]
      : [
          { id: 'main', type: 'target', position: Position.Top, x: w / 2, y: 0 },
          { id: 'main', type: 'source', position: Position.Bottom, x: w * 0.3, y: h, label: 'ok' },
          { id: 'fallback', type: 'source', position: Position.Bottom, x: w * 0.7, y: h, label: 'error' },
          { id: 'ai_languageModel', type: 'target', position: Position.Right, x: w, y: h * 0.2, socket: 'Model' },
          { id: 'ai_memory', type: 'target', position: Position.Right, x: w, y: h * 0.5, socket: 'Memory' },
          { id: 'ai_tool', type: 'target', position: Position.Right, x: w, y: h * 0.8, socket: 'Tools' },
        ]
  }

  if (cls === 'sub') {
    const id = category === 'model' ? 'ai_languageModel' : category === 'memory' ? 'ai_memory' : 'ai_tool'
    return lr
      ? [{ id, type: 'source', position: Position.Top, x: o.x + tw / 2, y: 0 }]
      : [{ id, type: 'source', position: Position.Left, x: 0, y: th / 2 }]
  }

  const inH = (): HandleSpec => ({
    id: 'main',
    type: 'target',
    position: lr ? Position.Left : Position.Top,
    x: lr ? 0 : tw / 2,
    y: lr ? th / 2 : 0,
  })
  // n outputs spread along the tile side that faces the flow
  const outAt = (id: string, i: number, n: number, label?: string): HandleSpec => {
    const f = (i + 0.5) / n
    return lr
      ? { id, type: 'source', position: Position.Right, x: tw, y: th * f, label }
      : { id, type: 'source', position: Position.Bottom, x: tw * f, y: th, label }
  }

  switch (category) {
    case 'condition':
      return [inH(), outAt('true', 0, 2, 'true'), outAt('false', 1, 2, 'false')]
    case 'router':
      return [inH(), outAt('route-0', 0, 4, 'A3'), outAt('route-1', 1, 4, 'A4'), outAt('route-2', 2, 4, 'A5'), outAt('route-3', 3, 4, 'A6')]
    case 'trigger':
      return [outAt('main', 0, 1)]
    case 'stop':
    case 'webhookResponse':
      return [inH()]
    case 'stickyNote':
      return []
    default:
      return [inH(), outAt('main', 0, 1)]
  }
}

/** Inline position of a handle inside its node (centred by CSS). */
export function handleStyle(spec: HandleSpec): CSSProperties {
  return { left: spec.x, top: spec.y }
}

/** Absolute handle bounds React Flow needs to draw edges before the first measure. */
export function seededHandles(category: NodeCategory, dir: FlowDir, w: number, h: number) {
  return handleSpecs(category, dir, w, h).map((s) => ({
    id: s.id,
    type: s.type,
    position: s.position,
    x: s.x - 4,
    y: s.y - 4,
    width: 8,
    height: 8,
  }))
}

export function isAttachment(category: NodeCategory): boolean {
  return category === 'model' || category === 'tool' || category === 'memory'
}
