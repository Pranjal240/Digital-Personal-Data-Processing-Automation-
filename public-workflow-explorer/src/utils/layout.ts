/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Deterministic stage-lane layout.
 *  - native     : the authored n8n coordinates (stage rows, steps run left to right)
 *  - vertical   : stages stacked top to bottom, steps inside a stage run left to right
 *  - horizontal : stages side by side left to right, steps inside a stage run top to bottom
 *  - free       : native coordinates, every node can be dragged
 *
 * Inside a stage an agent is laid out together with its model / memory / tool nodes as one
 * composite block, so attached nodes can never overlap neighbouring steps. Fallback agents are
 * moved onto their own lane beside the primary agent so the success wire never runs through them.
 */

import dagre from 'dagre'
import type { Node, Edge } from '@xyflow/react'
import type { NodeCategory } from '../types/workflow'
import { isAttachment, sizeFor, type FlowDir } from './nodeGeometry'

export type LayoutMode = 'native' | 'horizontal' | 'vertical' | 'free'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface LayoutResult {
  nodes: Node[]
  /** Stage background cards (stage id -> rect, flow coordinates). */
  cards: Record<string, Rect>
  dir: FlowDir
}

export const STAGE_ORDER = [
  'stage-01',
  'stage-02',
  'stage-03',
  'stage-04',
  'stage-05',
  'stage-06',
  'stage-07',
  'stage-08',
  'stage-09',
  'stage-09b',
  'stage-10',
  'stage-11',
  'stage-12',
]

const PAD_L = 44
const PAD_R = 44
const PAD_T = 104 // stage title + summary
const PAD_B = 48
const CARD_MIN_W = 560
const CARD_GAP_V = 120 // gap between stacked stage rows (room for stage-link wires)
const CARD_GAP_H = 150 // gap between side-by-side stage columns
const ATTACH_GAP = 24
const FALLBACK_GAP = 40
const MASTER_H = 96

interface Block {
  id: string // dagre id (agent id for composites)
  w: number
  h: number
  members: { id: string; dx: number; dy: number }[]
  isFallback: boolean
  primaryId?: string
}

const catOf = (n: Node): NodeCategory => (n.data?.raw as any)?._meta?.category
const stageOf = (n: Node): string | undefined => (n.data?.raw as any)?._meta?.stage?.id

function withSize<T extends Node>(node: T, x: number, y: number, w: number, h: number, dir: FlowDir): Node {
  return {
    ...node,
    hidden: false,
    position: { x: Math.round(x), y: Math.round(y) },
    initialWidth: w,
    initialHeight: h,
    measured: { width: w, height: h },
    data: { ...node.data, width: w, height: h, flowDir: dir },
  }
}

function nativeLayout(nodes: Node[], edges: Edge[]): LayoutResult {
  // The authored n8n file keeps its stage rows and the order and spacing of the main steps.
  // Three things are tidied so nothing runs through anything else:
  //  1. models, memory and tools sit in a row right under their agent,
  //  2. each fallback agent drops onto its own lane below its primary agent,
  //  3. stage cards grow to enclose their steps and later rows move down to keep a clear gap.
  const ATT_W = 150
  const ATT_GAP = 24
  const AGENT_H = sizeFor('agent', 'LR').h
  const AGENT_W = sizeFor('agent', 'LR').w
  const SUB_H = sizeFor('model', 'LR').h
  const ROW_GAP = 44
  const FALLBACK_DY = AGENT_H + ROW_GAP + SUB_H + ROW_GAP
  const STAGE_GAP = 90

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const pos = new Map<string, { x: number; y: number }>()
  nodes.forEach((n) => {
    const init = n.data?.initialPosition as number[] | undefined
    pos.set(n.id, { x: init ? init[0] : n.position.x, y: init ? init[1] : n.position.y })
  })
  const sizeOf = (n: Node) => sizeFor(catOf(n), 'LR')

  // a shared tool that feeds many agents stays where it was authored
  const fanOut = new Map<string, number>()
  edges.forEach((e) => {
    if ((e.data as any)?.connectionType !== 'main') fanOut.set(e.source, (fanOut.get(e.source) || 0) + 1)
  })
  const attachments = new Map<string, Node[]>()
  const attached = new Set<string>()
  edges.forEach((e) => {
    const t = (e.data as any)?.connectionType
    if (!t || t === 'main' || fanOut.get(e.source) !== 1) return
    const src = byId.get(e.source)
    const tgt = byId.get(e.target)
    if (!src || !tgt || catOf(tgt) !== 'agent') return
    attachments.set(tgt.id, [...(attachments.get(tgt.id) || []), src])
    attached.add(src.id)
  })
  const order: Record<string, number> = { model: 0, memory: 1, tool: 2 }

  // 2. fallback agents below their primary agent (keep the authored x)
  edges.forEach((e) => {
    const d = e.data as any
    if (d?.connectionType !== 'main' || d?.routeIndex !== 1) return
    const s = byId.get(e.source)
    const t = byId.get(e.target)
    if (!s || !t || catOf(s) !== 'agent' || catOf(t) !== 'agent') return
    const ps = pos.get(s.id)!
    const pt = pos.get(t.id)!
    pos.set(t.id, { x: pt.x, y: ps.y + FALLBACK_DY })
  })

  // 1. attachments in a row under their agent
  attachments.forEach((list, agentId) => {
    const ap = pos.get(agentId)!
    const sorted = [...list].sort((x, y) => (order[catOf(x)] ?? 9) - (order[catOf(y)] ?? 9))
    const total = sorted.length * ATT_W + (sorted.length - 1) * ATT_GAP
    let x = ap.x + AGENT_W / 2 - total / 2
    sorted.forEach((n) => {
      pos.set(n.id, { x, y: ap.y + AGENT_H + ROW_GAP })
      x += ATT_W + ATT_GAP
    })
  })

  // 3. stage by stage: grow the card, then push the following rows down if they would collide
  const ops = nodes.filter((n) => n.type !== 'stickyGroup')
  const cards: Record<string, Rect> = {}
  const nodeShift = new Map<string, number>()
  let prevBottom = -Infinity

  STAGE_ORDER.forEach((sid) => {
    const card = nodes.find((n) => n.type === 'stickyGroup' && stageOf(n) === sid && (n.data?.raw as any)?.name !== 'Sticky Note' && !String((n.data?.raw as any)?.name).includes('Master Overview'))
    if (!card) return
    const raw = card.data.raw as any
    const cp = pos.get(card.id)!
    let x = cp.x
    let w = raw?.parameters?.width || 1800
    let h = raw?.parameters?.height || 400

    const members = ops.filter((n) => stageOf(n) === sid)
    let minX = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    members.forEach((n) => {
      const p = pos.get(n.id)!
      const sz = sizeOf(n)
      const over = sz.w < 100 ? 43 : 0 // a tile's name is wider than the tile
      minX = Math.min(minX, p.x - over)
      maxX = Math.max(maxX, p.x + sz.w + over)
      maxY = Math.max(maxY, p.y + sz.h)
    })
    if (members.length) {
      const left = Math.min(x, minX - 40)
      const right = Math.max(x + w, maxX + 40)
      h = Math.max(h, maxY + 40 - cp.y)
      w = right - left
      x = left
    }

    const shift = Math.max(0, prevBottom + STAGE_GAP - cp.y)
    cards[sid] = { x, y: cp.y + shift, w, h }
    prevBottom = cp.y + shift + h
    nodeShift.set(card.id, shift)
    members.forEach((n) => nodeShift.set(n.id, shift))
    // the wrapper note around the shared evidence tool moves with its stage
    nodes.forEach((n) => {
      if (n.type === 'stickyGroup' && stageOf(n) === sid && (n.data?.raw as any)?.name === 'Sticky Note') nodeShift.set(n.id, shift)
    })
  })

  const out = nodes.map((node) => {
    const raw = node.data?.raw as any
    const p = pos.get(node.id)!
    const dy = nodeShift.get(node.id) ?? 0
    if (node.type !== 'stickyGroup') {
      const sz = sizeOf(node)
      return withSize(node, p.x, p.y + dy, sz.w, sz.h, 'LR')
    }
    const w = raw?.parameters?.width || 1800
    const h = raw?.parameters?.height || 400
    if (raw?.name !== 'Sticky Note' && !raw?.name?.includes('Master Overview')) {
      const c = cards[stageOf(node) || '']
      if (c) return withSize(node, c.x, c.y, c.w, c.h, 'LR')
    }
    return withSize(node, p.x, p.y + dy, w, h, 'LR')
  })
  return { nodes: out, cards, dir: 'LR' }
}

export function applyLayout(nodes: Node[], edges: Edge[], mode: LayoutMode): LayoutResult {
  if (mode === 'native' || mode === 'free') return nativeLayout(nodes, edges)

  const dir: FlowDir = mode === 'horizontal' ? 'TB' : 'LR'
  const ops = nodes.filter((n) => n.type !== 'stickyGroup')
  const byId = new Map(ops.map((n) => [n.id, n]))
  // node boxes depend on the view: the name sits under a tile in rows and beside it in columns
  const dims = new Map(ops.map((n) => [n.id, sizeFor(catOf(n), dir)]))
  const wOf = (n: Node) => dims.get(n.id)?.w ?? 280
  const hOf = (n: Node) => dims.get(n.id)?.h ?? 124

  // ---- relations ---------------------------------------------------------------------------
  const agentOfAttachment = new Map<string, string>()
  const attachmentsOfAgent = new Map<string, string[]>()
  edges.forEach((e) => {
    const t = (e.data as any)?.connectionType
    if (t !== 'ai_languageModel' && t !== 'ai_memory' && t !== 'ai_tool') return
    const s = byId.get(e.source)
    const a = byId.get(e.target)
    if (!s || !a || stageOf(s) !== stageOf(a)) return
    if (agentOfAttachment.has(s.id)) return
    agentOfAttachment.set(s.id, a.id)
    attachmentsOfAgent.set(a.id, [...(attachmentsOfAgent.get(a.id) || []), s.id])
  })

  const attachOrder: Record<string, number> = { model: 0, memory: 1, tool: 2 }
  const fallbackToPrimary = new Map<string, string>()
  edges.forEach((e) => {
    if ((e.data as any)?.connectionType !== 'main') return
    if ((e.data as any)?.routeIndex !== 1) return
    const s = byId.get(e.source)
    const t = byId.get(e.target)
    if (s && t && catOf(s) === 'agent' && catOf(t) === 'agent') fallbackToPrimary.set(t.id, s.id)
  })

  // ---- per-stage layout --------------------------------------------------------------------
  const rel = new Map<string, { x: number; y: number }>() // node id -> position relative to its stage origin
  const stageSize = new Map<string, { w: number; h: number }>()

  STAGE_ORDER.forEach((stageId) => {
    const stageNodes = ops.filter((n) => stageOf(n) === stageId)
    if (!stageNodes.length) return
    const ids = new Set(stageNodes.map((n) => n.id))

    // composite blocks
    const blocks = new Map<string, Block>()
    const owner = new Map<string, string>() // node id -> block id
    stageNodes.forEach((n) => {
      if (isAttachment(catOf(n)) && agentOfAttachment.has(n.id) && ids.has(agentOfAttachment.get(n.id)!)) return
      const attIds = (attachmentsOfAgent.get(n.id) || [])
        .map((id) => byId.get(id)!)
        .sort((a, b) => (attachOrder[catOf(a)] ?? 9) - (attachOrder[catOf(b)] ?? 9))
      let w = wOf(n)
      let h = hOf(n)
      const members = [{ id: n.id, dx: 0, dy: 0 }]
      if (attIds.length) {
        if (dir === 'LR') {
          const rowW = attIds.reduce((s, a) => s + wOf(a), 0) + ATTACH_GAP * (attIds.length - 1)
          const rowH = Math.max(...attIds.map(hOf))
          w = Math.max(wOf(n), rowW)
          h = hOf(n) + ATTACH_GAP + rowH
          members[0].dx = (w - wOf(n)) / 2
          let cx = (w - rowW) / 2
          attIds.forEach((a) => {
            members.push({ id: a.id, dx: cx, dy: hOf(n) + ATTACH_GAP })
            cx += wOf(a) + ATTACH_GAP
          })
        } else {
          const colH = attIds.reduce((s, a) => s + hOf(a), 0) + ATTACH_GAP * (attIds.length - 1)
          const colW = Math.max(...attIds.map(wOf))
          w = wOf(n) + ATTACH_GAP * 1.5 + colW
          h = Math.max(hOf(n), colH)
          members[0].dy = (h - hOf(n)) / 2
          let cy = (h - colH) / 2
          attIds.forEach((a) => {
            members.push({ id: a.id, dx: wOf(n) + ATTACH_GAP * 1.5, dy: cy })
            cy += hOf(a) + ATTACH_GAP
          })
        }
      }
      const block: Block = {
        id: n.id,
        w,
        h,
        members,
        isFallback: fallbackToPrimary.has(n.id),
        primaryId: fallbackToPrimary.get(n.id),
      }
      blocks.set(n.id, block)
      members.forEach((m) => owner.set(m.id, n.id))
    })

    // dagre over blocks using main flow edges that stay inside the stage
    const g = new dagre.graphlib.Graph()
    g.setDefaultEdgeLabel(() => ({}))
    g.setGraph({
      rankdir: dir,
      nodesep: dir === 'LR' ? 40 : 120,
      ranksep: dir === 'LR' ? 150 : 74,
      ranker: 'network-simplex',
      marginx: 0,
      marginy: 0,
    })
    blocks.forEach((b) => g.setNode(b.id, { width: b.w, height: b.h }))
    edges.forEach((e) => {
      if ((e.data as any)?.connectionType !== 'main') return
      const a = owner.get(e.source)
      const b = owner.get(e.target)
      if (!a || !b || a === b) return
      if (!g.hasEdge(a, b)) g.setEdge(a, b)
    })
    dagre.layout(g)

    // top-left of every block, then move fallback agents onto their own lane
    const pos = new Map<string, { x: number; y: number }>()
    blocks.forEach((b) => {
      const p = g.node(b.id)
      pos.set(b.id, { x: p.x - b.w / 2, y: p.y - b.h / 2 })
    })
    blocks.forEach((b) => {
      if (!b.isFallback || !b.primaryId) return
      const prim = blocks.get(b.primaryId)
      const pp = pos.get(b.primaryId)
      const fp = pos.get(b.id)
      if (!prim || !pp || !fp) return
      if (dir === 'LR') {
        fp.y = pp.y + prim.h + FALLBACK_GAP
      } else {
        fp.x = pp.x + prim.w + FALLBACK_GAP
      }
    })

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    blocks.forEach((b) => {
      const p = pos.get(b.id)!
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x + b.w)
      maxY = Math.max(maxY, p.y + b.h)
    })

    const w = Math.max(CARD_MIN_W, Math.round(maxX - minX + PAD_L + PAD_R))
    const h = Math.round(maxY - minY + PAD_T + PAD_B)
    stageSize.set(stageId, { w, h })
    // centre content horizontally if the card is wider than the content
    const extraX = Math.max(0, (w - (maxX - minX + PAD_L + PAD_R)) / 2)
    blocks.forEach((b) => {
      const p = pos.get(b.id)!
      b.members.forEach((m) => {
        rel.set(m.id, {
          x: p.x - minX + PAD_L + extraX + m.dx,
          y: p.y - minY + PAD_T + m.dy,
        })
      })
    })
  })

  // ---- stage cards -------------------------------------------------------------------------
  const cards: Record<string, Rect> = {}
  const top = MASTER_H + 64
  let cursor = 0
  STAGE_ORDER.forEach((stageId) => {
    const s = stageSize.get(stageId)
    if (!s) return
    if (dir === 'LR') {
      cards[stageId] = { x: 0, y: top + cursor, w: s.w, h: s.h }
      cursor += s.h + CARD_GAP_V
    } else {
      cards[stageId] = { x: cursor, y: top, w: s.w, h: s.h }
      cursor += s.w + CARD_GAP_H
    }
  })

  const firstCards = STAGE_ORDER.slice(0, 3).map((id) => cards[id]).filter(Boolean)
  const masterW =
    dir === 'LR'
      ? Math.max(640, cards['stage-01']?.w ?? 800)
      : Math.max(1100, firstCards.reduce((s, c) => s + c.w, 0) + CARD_GAP_H * (firstCards.length - 1))

  // ---- write positions ---------------------------------------------------------------------
  const out = nodes.map((node) => {
    if (node.type === 'stickyGroup') {
      const raw = node.data?.raw as any
      const name: string = raw?.name || ''
      if (name.includes('Master Overview')) return withSize(node, 0, 0, masterW, MASTER_H, dir)
      if (name === 'Sticky Note') return { ...node, hidden: true }
      const sid = stageOf(node)
      const c = sid ? cards[sid] : undefined
      if (!c) return { ...node, hidden: true }
      return withSize(node, c.x, c.y, c.w, c.h, dir)
    }
    const sid = stageOf(node)
    const p = rel.get(node.id)
    const c = sid ? cards[sid] : undefined
    if (!p || !c) return withSize(node, node.position.x, node.position.y, wOf(node), hOf(node), dir)
    return withSize(node, c.x + p.x, c.y + p.y, wOf(node), hOf(node), dir)
  })

  return { nodes: out, cards, dir }
}
