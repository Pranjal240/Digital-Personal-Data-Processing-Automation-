/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Silhouette per node kind. Handles stay on straight edges so wires always meet the outline.
 */

import type { NodeCategory } from '../types/workflow'

export type ShapeKind =
  | 'module' // agents: notched corners
  | 'entry' // triggers: rounded start
  | 'decision' // if / switch: chamfered
  | 'terminal' // stop: octagon
  | 'call' // http: pointed out
  | 'reply' // response: pointed in
  | 'store' // database
  | 'script' // code
  | 'mail'
  | 'gate' // human
  | 'chip' // model
  | 'tool'
  | 'memory'
  | 'plain'

export function shapeKind(cat: NodeCategory, type: string): ShapeKind {
  if (type.endsWith('errorTrigger')) return 'entry'
  switch (cat) {
    case 'agent':
      return 'module'
    case 'trigger':
      return 'entry'
    case 'condition':
    case 'router':
      return 'decision'
    case 'stop':
      return 'terminal'
    case 'http':
      return 'call'
    case 'webhookResponse':
      return 'reply'
    case 'database':
      return 'store'
    case 'code':
      return 'script'
    case 'notification':
      return 'mail'
    case 'humanGate':
      return 'gate'
    case 'model':
      return 'chip'
    case 'tool':
      return 'tool'
    case 'memory':
      return 'memory'
    default:
      return 'plain'
  }
}

const f = (n: number) => Math.round(n * 10) / 10

export function outline(kind: ShapeKind, w: number, h: number): string {
  switch (kind) {
    case 'module': {
      const c = 16
      return `M${c} 0H${w}V${h - c}L${w - c} ${h}H0V${c}Z`
    }
    case 'entry': {
      const r = Math.min(26, h / 2)
      return `M${r} 0H${w}V${h}H${r}A${r} ${r} 0 0 1 ${r} 0Z`
    }
    case 'decision': {
      const c = 14
      return `M${c} 0H${w - c}L${w} ${c}V${h - c}L${w - c} ${h}H${c}L0 ${h - c}V${c}Z`
    }
    case 'terminal': {
      const c = 18
      return `M${c} 0H${w - c}L${w} ${c}V${h - c}L${w - c} ${h}H${c}L0 ${h - c}V${c}Z`
    }
    case 'call': {
      const t = 16
      return `M0 0H${w - t}L${w} ${f(h / 2)}L${w - t} ${h}H0Z`
    }
    case 'reply': {
      const t = 16
      return `M${t} 0H${w}V${h}H${t}L0 ${f(h / 2)}Z`
    }
    case 'chip': {
      const r = 14
      return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${2 * r}V${h - 2 * r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 ${r} ${h - 2 * r}V${2 * r}A${r} ${r} 0 0 1 ${r} 0Z`
    }
    case 'store':
    case 'memory': {
      const r = 6
      return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`
    }
    case 'mail':
    case 'gate':
    case 'tool':
    case 'script':
    case 'plain':
    default: {
      const r = 4
      return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`
    }
  }
}

/** Extra thin strokes that make the silhouette read as the thing it is. */
export function decor(kind: ShapeKind, w: number, h: number): string[] {
  switch (kind) {
    case 'store':
      return [`M0 13Q${f(w / 2)} 22 ${w} 13`, `M0 ${h - 9}Q${f(w / 2)} ${h} ${w} ${h - 9}`]
    case 'script':
      return [`M30 0V${h}`]
    case 'mail':
      return [`M0 0L${f(w / 2)} ${f(h * 0.46)}L${w} 0`]
    case 'memory':
      return [`M10 ${h - 8}H${w - 10}`, `M16 ${h - 14}H${w - 16}`]
    case 'tool':
      return [`M0 12H10`, `M${w - 10} ${h - 12}H${w}`]
    case 'module':
      return [`M16 0V${h}`]
    default:
      return []
  }
}
