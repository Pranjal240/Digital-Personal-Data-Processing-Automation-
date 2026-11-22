/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import { useState, useMemo, useCallback } from 'react'
import type { Node, Edge, NodeChange } from '@xyflow/react'
import type { WorkflowNode, NodeCategory } from '../types/workflow'
import { applyLayout, STAGE_ORDER, type LayoutMode, type Rect } from '../utils/layout'
import { seededHandles, sizeFor, type FlowDir } from '../utils/nodeGeometry'
import {
  BASE_EDGES,
  idToNode,
  nextSteps,
  previousSteps,
  traceFrom,
  workflowData,
  type WorkflowEdgeData,
} from '../utils/graphData'
import type { FlowNodeState, FlowEdgeState } from './useFlowSimulation'

export type TraceMode = 'both' | 'up' | 'down'
export type TraceRole = 'self' | 'up' | 'down' | 'attached'

export interface FlowOverlay {
  active: boolean
  nodeState: Map<string, { state: FlowNodeState; visits: number }>
  edgeState: Map<string, FlowEdgeState>
  stepMs: number
}

const NODE_TYPE: Partial<Record<NodeCategory, string>> = {
  stickyNote: 'stickyGroup',
  agent: 'agent',
  model: 'model',
  tool: 'tool',
  memory: 'memory',
}

const BASE_NODES: Node[] = workflowData.nodes.map((n) => {
  const category = n._meta.category
  const isSticky = category === 'stickyNote'
  const { w, h } = sizeFor(category)
  const width = isSticky ? n.parameters?.width || 1800 : w
  const height = isSticky ? n.parameters?.height || 400 : h
  return {
    id: n.id,
    type: NODE_TYPE[category] || 'generic',
    position: { x: n.position[0], y: n.position[1] },
    initialWidth: width,
    initialHeight: height,
    data: { raw: n, initialPosition: n.position, width, height, flowDir: 'LR' },
    zIndex: isSticky ? -10 : 10,
    selectable: !isSticky,
    focusable: !isSticky,
  } as Node
})

export function useWorkflowGraph(flow: FlowOverlay) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [traceMode, setTraceMode] = useState<TraceMode>('both')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeStageId, setActiveStageId] = useState<string | null>(null)
  const [activeCategory, setActiveCategory] = useState<NodeCategory | 'all'>('all')
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>('vertical')
  const [showAux, setShowAux] = useState(false)
  const [resilience, setResilience] = useState(false)
  const [live, setLive] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [customPositions, setCustomPositions] = useState<Map<string, { x: number; y: number }>>(new Map())

  // Free mode starts from whichever view the user was in, then lets every node move.
  const [freeBase, setFreeBase] = useState<LayoutMode>('vertical')

  const layouted = useMemo(
    () => applyLayout(BASE_NODES, BASE_EDGES, layoutMode === 'free' ? freeBase : layoutMode),
    [layoutMode, freeBase]
  )

  const trace = useMemo(() => (selectedNodeId ? traceFrom(selectedNodeId) : null), [selectedNodeId])

  const processed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const tracing = !!trace
    const flowOn = flow.active

    const showUp = traceMode !== 'down'
    const showDown = traceMode !== 'up'

    const roleOf = (id: string): TraceRole | null => {
      if (!trace) return null
      if (id === selectedNodeId) return 'self'
      if (showUp && trace.up.nodes.has(id)) return 'up'
      if (showDown && trace.down.nodes.has(id)) return 'down'
      if (trace.attached.nodes.has(id)) return 'attached'
      return null
    }

    const nodes: Node[] = layouted.nodes.map((node) => {
      const raw = node.data.raw as WorkflowNode
      const isSticky = raw._meta.category === 'stickyNote'
      const custom = customPositions.get(node.id)

      let dimmed = false
      if (!isSticky) {
        const matchesQ =
          !q ||
          raw.name.toLowerCase().includes(q) ||
          raw.type.toLowerCase().includes(q) ||
          raw._meta.stage.name.toLowerCase().includes(q) ||
          (raw._meta.agentId?.toLowerCase().includes(q) ?? false)
        const matchesStage = !activeStageId || raw._meta.stage.id === activeStageId
        const matchesCat = activeCategory === 'all' || raw._meta.category === activeCategory
        const guarded = !!(raw as any).retryOnFail || (raw as any).onError === 'continueErrorOutput'
        dimmed = !(matchesQ && matchesStage && matchesCat) || (resilience && !guarded)
      }

      const role = isSticky ? null : roleOf(node.id)
      const fs = isSticky ? undefined : flow.nodeState.get(node.id)

      const category = raw._meta.category
      const dir = (node.data.flowDir as FlowDir) || 'LR'
      const w = (node.data.width as number) || 270
      const h = (node.data.height as number) || 104

      return {
        ...node,
        position: custom || node.position,
        draggable: layoutMode === 'free' && !isSticky,
        // pre-seeded handle bounds so wires land on the right handle on the very first paint
        ...(isSticky ? {} : { handles: seededHandles(category, dir, w, h) }),
        data: {
          ...node.data,
          selected: selectedNodeId === node.id,
          trace: role,
          traceOn: tracing && !isSticky,
          dimmed,
          flow: fs?.state ?? (flowOn && !isSticky ? 'idle' : undefined),
          flowVisits: fs?.visits ?? 0,
          flowOn,
          stepMs: flow.stepMs,
          activeStage: !isSticky ? undefined : activeStageId === raw._meta.stage.id,
        },
      } as Node
    })

    const lanes = layouted.cards
    const dir = layouted.dir

    const edges: Edge[] = BASE_EDGES.map((edge) => {
      const d = edge.data as WorkflowEdgeData
      let t: 'up' | 'down' | 'attached' | 'loop' | null = null
      if (trace) {
        if (showUp && trace.up.edges.has(edge.id)) t = 'up'
        else if (showDown && trace.down.edges.has(edge.id)) t = 'down'
        else if (trace.attached.edges.has(edge.id)) t = 'attached'
        else if (trace.loops.has(edge.id)) t = 'loop'
      }
      const fs = flow.edgeState.get(edge.id)
      const aux = d.kind === 'loop' || d.kind === 'shared'
      const visible = !aux || showAux || !!t || !!fs

      // gap centre between the two stage cards, so stage links run in the free lane
      let lane: number | undefined
      let laneAxis: 'x' | 'y' | undefined
      let entry: number | undefined
      if (d.kind === 'stage-link') {
        const a = lanes[idToNode.get(edge.source)!._meta.stage.id]
        const b = lanes[idToNode.get(edge.target)!._meta.stage.id]
        if (a && b) {
          if (dir === 'LR') {
            lane = (a.y + a.h + b.y) / 2
            laneAxis = 'y'
            entry = b.x - 18
          } else {
            lane = (a.x + a.w + b.x) / 2
            laneAxis = 'x'
            entry = b.y + 92
          }
        }
      }

      return {
        ...edge,
        hidden: !visible,
        zIndex: fs ? 20 : t ? 15 : 1,
        data: {
          ...d,
          trace: t,
          traceOn: tracing,
          flow: fs,
          flowOn,
          stepMs: flow.stepMs,
          lane: layoutMode === 'free' ? undefined : lane,
          laneAxis,
          entry,
          live,
          stage: idToNode.get(edge.source)?._meta.stage.id.replace('stage-', ''),
          dir,
        },
      } as Edge
    })

    return { nodes, edges }
  }, [
    layouted,
    layoutMode,
    searchQuery,
    activeStageId,
    activeCategory,
    selectedNodeId,
    trace,
    traceMode,
    showAux,
    resilience,
    live,
    customPositions,
    flow,
  ])

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setCustomPositions((prev) => {
      let next: Map<string, { x: number; y: number }> | null = null
      changes.forEach((c) => {
        if (c.type === 'position' && c.position) {
          if (!next) next = new Map(prev)
          next.set(c.id, c.position)
        }
      })
      return next || prev
    })
  }, [])

  const setLayoutMode = useCallback(
    (mode: LayoutMode) => {
      setCustomPositions(new Map())
      if (mode === 'free' && layoutMode !== 'free') setFreeBase(layoutMode)
      setLayoutModeState(mode)
    },
    [layoutMode]
  )

  const resetLayout = useCallback(() => {
    setCustomPositions(new Map())
    setLayoutModeState('vertical')
    setActiveStageId(null)
    setActiveCategory('all')
    setSearchQuery('')
    setSelectedNodeId(null)
    setTraceMode('both')
    setShowAux(false)
    setResilience(false)
  }, [])

  const selectNode = useCallback((id: string | null) => {
    setSelectedNodeId(id)
  }, [])

  const focusAgent = useCallback(
    (agentId: string) => {
      const num = agentId.replace(/\D/g, '')
      const match = workflowData.nodes.find(
        (n) => n._meta.category === 'agent' && !n.name.toLowerCase().startsWith('fallback') && n.name.startsWith(`Agent ${num}:`)
      )
      if (match) {
        setSelectedNodeId(match.id)
        return match
      }
      return null
    },
    []
  )

  const selectedNode = useMemo(() => (selectedNodeId ? idToNode.get(selectedNodeId) || null : null), [selectedNodeId])

  const { connectedInbound, connectedOutbound } = useMemo(() => {
    if (!selectedNodeId) return { connectedInbound: [], connectedOutbound: [] }
    const mk = (id: string, edgeId: string) => {
      const n = idToNode.get(id)!
      const d = BASE_EDGES.find((e) => e.id === edgeId)!.data as WorkflowEdgeData
      return { id: n.id, name: n.name, type: n.type, connType: d.connectionType, label: d.label }
    }
    const inbound = BASE_EDGES.filter((e) => e.target === selectedNodeId).map((e) => mk(e.source, e.id))
    const outbound = BASE_EDGES.filter((e) => e.source === selectedNodeId).map((e) => mk(e.target, e.id))
    return { connectedInbound: inbound, connectedOutbound: outbound }
  }, [selectedNodeId])

  const stageRects: Record<string, Rect> = layouted.cards

  return {
    nodes: processed.nodes,
    edges: processed.edges,
    onNodesChange,
    resetLayout,
    selectedNode,
    selectedNodeId,
    selectNode,
    focusAgent,
    searchQuery,
    setSearchQuery,
    activeStageId,
    setActiveStageId,
    activeCategory,
    setActiveCategory,
    layoutMode,
    setLayoutMode,
    traceMode,
    setTraceMode,
    showAux,
    setShowAux,
    resilience,
    setResilience,
    live,
    setLive,
    idToNode,
    totalNodes: workflowData.nodes.length,
    stageRects,
    layoutDir: layouted.dir,
    connectedInbound,
    connectedOutbound,
    nextSteps,
    previousSteps,
    stageOrder: STAGE_ORDER,
  }
}
