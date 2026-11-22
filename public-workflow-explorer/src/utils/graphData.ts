/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Pure graph data derived from the sanitized n8n export: edges, indexes and path tracing.
 */

import type { Edge } from '@xyflow/react'
import workflowDataRaw from '../data/workflow.json'
import type { SanitizedWorkflow, WorkflowNode, NodeCategory } from '../types/workflow'
import { STAGE_ORDER } from './layout'
import type { GraphIndex } from './flowScenarios'

export const workflowData = workflowDataRaw as unknown as SanitizedWorkflow

export type EdgeKind = 'main' | 'branch' | 'attach' | 'stage-link' | 'loop' | 'shared'

export interface WorkflowEdgeData extends Record<string, unknown> {
  connectionType: 'main' | 'ai_languageModel' | 'ai_tool' | 'ai_memory'
  routeIndex: number
  kind: EdgeKind
  label?: string
  /** Lane coordinate (gap centre) for stage-link wires, set by the layout. */
  lane?: number
  laneAxis?: 'x' | 'y'
}

export const nameToId = new Map<string, string>()
export const idToNode = new Map<string, WorkflowNode>()
workflowData.nodes.forEach((n) => {
  nameToId.set(n.name, n.id)
  idToNode.set(n.id, n)
})

const stageIndex = (id: string) => {
  const s = idToNode.get(id)?._meta.stage.id
  return s ? STAGE_ORDER.indexOf(s) : -1
}

function sourceHandleFor(
  connType: string,
  sourceName: string,
  sourceCat: NodeCategory,
  routeIndex: number
): string {
  if (connType === 'ai_languageModel' || connType === 'ai_tool' || connType === 'ai_memory') return connType
  if (sourceCat === 'condition') return routeIndex === 0 ? 'true' : 'false'
  if (sourceCat === 'router' || sourceName.startsWith('Switch:')) return `route-${routeIndex}`
  if (sourceCat === 'agent' && routeIndex === 1) return 'fallback'
  return 'main'
}

// the evidence tool that feeds many agents across stages
const sharedToolIds = new Set<string>()
{
  const targetStages = new Map<string, Set<string>>()
  Object.entries(workflowData.connections).forEach(([sourceName, types]) => {
    const sid = nameToId.get(sourceName)
    if (!sid || !types.ai_tool) return
    types.ai_tool.forEach((route) =>
      route.forEach((t) => {
        const tid = nameToId.get(t.node)
        if (!tid) return
        const set = targetStages.get(sid) || new Set<string>()
        set.add(idToNode.get(tid)!._meta.stage.id)
        targetStages.set(sid, set)
      })
    )
  })
  targetStages.forEach((set, sid) => {
    if (set.size > 1) sharedToolIds.add(sid)
  })
}
export { sharedToolIds }

export const BASE_EDGES: Edge[] = (() => {
  const edges: Edge[] = []
  Object.entries(workflowData.connections).forEach(([sourceName, connTypes]) => {
    const sourceId = nameToId.get(sourceName)
    if (!sourceId) return
    const sourceCat = idToNode.get(sourceId)!._meta.category

    Object.entries(connTypes).forEach(([connType, routes]) => {
      routes.forEach((route, routeIndex) => {
        route.forEach((target, targetIndex) => {
          const targetId = nameToId.get(target.node)
          if (!targetId) return

          const sourceHandle = sourceHandleFor(connType, sourceName, sourceCat, routeIndex)
          const targetHandle = connType === 'main' ? 'main' : connType
          const isAttach = connType !== 'main'

          let kind: EdgeKind = 'main'
          let label: string | undefined
          if (isAttach) {
            kind = sharedToolIds.has(sourceId) ? 'shared' : 'attach'
          } else {
            const si = stageIndex(sourceId)
            const ti = stageIndex(targetId)
            if (ti < si) {
              kind = 'loop'
              label = 'retry loop'
            } else if (ti > si) {
              kind = 'stage-link'
            } else if (sourceHandle !== 'main') {
              kind = 'branch'
            }
            if (sourceHandle === 'fallback') label = 'error'
            else if (sourceHandle === 'true') label = 'true'
            else if (sourceHandle === 'false') label = 'false'
            else if (sourceHandle.startsWith('route-')) label = `A${3 + Number(sourceHandle.slice(6))}`
            // branching wires that leave the stage stay stage links but keep their label
          }

          edges.push({
            id: `e-${sourceId}-${targetId}-${connType}-${routeIndex}-${targetIndex}`,
            source: sourceId,
            target: targetId,
            sourceHandle,
            targetHandle,
            type: 'workflow',
            selectable: false,
            focusable: false,
            data: {
              connectionType: connType as WorkflowEdgeData['connectionType'],
              routeIndex,
              kind,
              label: kind === 'loop' ? label : label,
            } satisfies WorkflowEdgeData,
          })
        })
      })
    })
  })
  return edges
})()

export const GRAPH_INDEX: GraphIndex = {
  nameToId,
  idToName: new Map(workflowData.nodes.map((n) => [n.id, n.name])),
  edges: BASE_EDGES.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle,
    connectionType: (e.data as WorkflowEdgeData).connectionType,
    routeIndex: (e.data as WorkflowEdgeData).routeIndex,
  })),
  categoryOf: (id) => idToNode.get(id)?._meta.category ?? 'other',
  stageOf: (id) => idToNode.get(id)?._meta.stage.id ?? '',
}

// ---------------------------------------------------------------------------------------------
// Path tracing
// ---------------------------------------------------------------------------------------------
const forward = new Map<string, { edge: string; node: string }[]>()
const backward = new Map<string, { edge: string; node: string }[]>()
BASE_EDGES.forEach((e) => {
  const d = e.data as WorkflowEdgeData
  if (d.connectionType !== 'main' || d.kind === 'loop') return
  forward.set(e.source, [...(forward.get(e.source) || []), { edge: e.id, node: e.target }])
  backward.set(e.target, [...(backward.get(e.target) || []), { edge: e.id, node: e.source }])
})

function walk(start: string, adj: Map<string, { edge: string; node: string }[]>) {
  const nodes = new Set<string>()
  const edges = new Set<string>()
  const queue = [start]
  while (queue.length) {
    const cur = queue.shift()!
    ;(adj.get(cur) || []).forEach(({ edge, node }) => {
      edges.add(edge)
      if (!nodes.has(node) && node !== start) {
        nodes.add(node)
        queue.push(node)
      }
    })
  }
  return { nodes, edges }
}

export interface TraceResult {
  up: { nodes: Set<string>; edges: Set<string> }
  down: { nodes: Set<string>; edges: Set<string> }
  /** Model / memory / tool nodes wired into the selected node. */
  attached: { nodes: Set<string>; edges: Set<string> }
  /** Loop-back wires that leave or enter the selected node. */
  loops: Set<string>
}

const traceCache = new Map<string, TraceResult>()

export function traceFrom(nodeId: string): TraceResult {
  const hit = traceCache.get(nodeId)
  if (hit) return hit
  const attached = { nodes: new Set<string>(), edges: new Set<string>() }
  const loops = new Set<string>()
  BASE_EDGES.forEach((e) => {
    const d = e.data as WorkflowEdgeData
    if (d.connectionType !== 'main' && (e.target === nodeId || e.source === nodeId)) {
      attached.edges.add(e.id)
      attached.nodes.add(e.target === nodeId ? e.source : e.target)
    }
    if (d.kind === 'loop' && (e.target === nodeId || e.source === nodeId)) loops.add(e.id)
  })
  const res = { up: walk(nodeId, backward), down: walk(nodeId, forward), attached, loops }
  traceCache.set(nodeId, res)
  return res
}

/** Agents reachable from here in n8n execution order, used for the "what happens next" summary. */
export function nextSteps(nodeId: string): { id: string; edgeId: string; label?: string }[] {
  return BASE_EDGES.filter((e) => e.source === nodeId && (e.data as WorkflowEdgeData).connectionType === 'main').map((e) => ({
    id: e.target,
    edgeId: e.id,
    label: (e.data as WorkflowEdgeData).label,
  }))
}

export function previousSteps(nodeId: string): { id: string; edgeId: string; label?: string }[] {
  return BASE_EDGES.filter((e) => e.target === nodeId && (e.data as WorkflowEdgeData).connectionType === 'main').map((e) => ({
    id: e.source,
    edgeId: e.id,
    label: (e.data as WorkflowEdgeData).label,
  }))
}

// ---------------------------------------------------------------------------------------------
// Technical identifiers and agent sockets
// ---------------------------------------------------------------------------------------------
const codeMap = new Map<string, string>()
{
  const counters = new Map<string, number>()
  workflowData.nodes.forEach((n) => {
    if (n._meta.category === 'stickyNote') return
    const sid = n._meta.stage.id.replace('stage-', '')
    const c = (counters.get(sid) || 0) + 1
    counters.set(sid, c)
    codeMap.set(n.id, `${sid}.${String(c).padStart(2, '0')}`)
  })
}
/** Stable stage.sequence identifier such as 04.07. */
export const nodeCode = (id: string) => codeMap.get(id) ?? ''
const idByCode = new Map<string, string>()
codeMap.forEach((code, id) => idByCode.set(code, id))
export const idFromCode = (code: string) => idByCode.get(code)

export interface AgentSockets {
  model?: WorkflowNode
  memory?: WorkflowNode
  tools: WorkflowNode[]
}
const sockets = new Map<string, AgentSockets>()
BASE_EDGES.forEach((e) => {
  const d = e.data as WorkflowEdgeData
  if (d.connectionType === 'main') return
  const src = idToNode.get(e.source)
  const tgt = idToNode.get(e.target)
  if (!src || !tgt || tgt._meta.category !== 'agent') return
  const s = sockets.get(tgt.id) || { tools: [] }
  if (d.connectionType === 'ai_languageModel') s.model = src
  else if (d.connectionType === 'ai_memory') s.memory = src
  else if (d.connectionType === 'ai_tool') s.tools.push(src)
  sockets.set(tgt.id, s)
})
export const socketsOf = (agentId: string): AgentSockets => sockets.get(agentId) || { tools: [] }

/** Per-stage counters for stage card headers. */
export const STAGE_STATS: Record<string, { nodes: number; agents: number; guarded: number }> = {}
workflowData.nodes.forEach((n) => {
  if (n._meta.category === 'stickyNote') return
  const st = (STAGE_STATS[n._meta.stage.id] ||= { nodes: 0, agents: 0, guarded: 0 })
  st.nodes++
  if (n._meta.category === 'agent' && !n.name.toLowerCase().startsWith('fallback')) st.agents++
  const a = n as any
  if (a.retryOnFail || a.onError === 'continueErrorOutput') st.guarded++
})
