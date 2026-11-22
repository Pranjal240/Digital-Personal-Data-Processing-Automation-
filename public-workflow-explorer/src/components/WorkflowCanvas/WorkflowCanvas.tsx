/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  ReactFlow,
  Background,
  MiniMap,
  useReactFlow,
  useStore,
  BackgroundVariant,
  type Node,
  type Edge,
  type NodeMouseHandler,
  type NodeChange,
} from '@xyflow/react'
import { TechNode } from './nodes/NodeShell'
import { StickyGroupNode } from './nodes/StickyGroupNode'
import { CustomWorkflowEdge } from './edges/CustomWorkflowEdge'
import { ControlsBar } from './ControlsBar'
import { Locate } from 'lucide-react'
import type { LayoutMode, Rect } from '../../utils/layout'
import { STAGE_ORDER } from '../../utils/layout'

interface WorkflowCanvasProps {
  nodes: Node[]
  edges: Edge[]
  onNodesChange: (changes: NodeChange[]) => void
  selectedNodeId: string | null
  onSelectNode: (nodeId: string | null) => void
  layoutMode: LayoutMode
  onChangeLayoutMode: (mode: LayoutMode) => void
  onResetLayout: () => void
  theme: 'dark' | 'light'
  activeStageId: string | null
  stageRects: Record<string, Rect>
  showAux: boolean
  onToggleAux: () => void
  resilience: boolean
  onToggleResilience: () => void
  live: boolean
  onToggleLive: () => void
  flowOpen: boolean
  onToggleFlow: () => void
  /** Node the simulator is on right now. */
  flowNodeId: string | null
  followCamera: boolean
}

const nodeTypes = {
  agent: TechNode,
  model: TechNode,
  tool: TechNode,
  memory: TechNode,
  generic: TechNode,
  stickyGroup: StickyGroupNode,
} as never

const edgeTypes = { workflow: CustomWorkflowEdge } as never

const MINIMAP_COLORS: Record<string, string> = {
  agent: '#4338ca',
  model: '#b45309',
  tool: '#0e7490',
  memory: '#047857',
}

export const WorkflowCanvas: React.FC<WorkflowCanvasProps> = ({
  nodes,
  edges,
  onNodesChange,
  selectedNodeId,
  onSelectNode,
  layoutMode,
  onChangeLayoutMode,
  onResetLayout,
  theme,
  activeStageId,
  stageRects,
  showAux,
  onToggleAux,
  resilience,
  onToggleResilience,
  live,
  onToggleLive,
  flowOpen,
  onToggleFlow,
  flowNodeId,
  followCamera,
}) => {
  const { zoomIn, zoomOut, fitView, fitBounds, setCenter, setViewport, getZoom } = useReactFlow()
  const [showMinimap, setShowMinimap] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches
  )
  // keep the camera inside the diagram so the canvas can never be panned to empty space
  const bounds = useMemo(() => {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    nodes.forEach((n) => {
      if (n.hidden) return
      const w = (n.data as { width?: number })?.width || 280
      const h = (n.data as { height?: number })?.height || 120
      minX = Math.min(minX, n.position.x)
      minY = Math.min(minY, n.position.y)
      maxX = Math.max(maxX, n.position.x + w)
      maxY = Math.max(maxY, n.position.y + h)
    })
    return { minX, minY, maxX, maxY }
  }, [nodes])
  const extent: [[number, number], [number, number]] = [
    [bounds.minX - 500, bounds.minY - 400],
    [bounds.maxX + 500, bounds.maxY + 500],
  ]
  const wrapRef = useRef<HTMLDivElement>(null)
  // until the person moves the camera themselves, keep the opening frame correct as the canvas settles
  const userMoved = useRef(false)
  const nodesRef = useRef(nodes)
  const rectsRef = useRef(stageRects)
  // keep the latest graph available to camera effects without re-running them on every step
  useEffect(() => {
    nodesRef.current = nodes
    rectsRef.current = stageRects
  }, [nodes, stageRects])

  const centerOn = useCallback(
    (id: string, minZoom: number, duration: number) => {
      const n = nodesRef.current.find((x) => x.id === id)
      if (!n) return
      const w = (n.data as { width?: number })?.width || 270
      const h = (n.data as { height?: number })?.height || 104
      setCenter(n.position.x + w / 2, n.position.y + h / 2, { zoom: Math.max(getZoom(), minZoom), duration })
    },
    [setCenter, getZoom]
  )

  /** Open on the first stages at a readable zoom, anchored top-left. */
  const focusStart = useCallback(
    (duration = 0) => {
      const rects = STAGE_ORDER.slice(0, 1)
        .map((id) => rectsRef.current[id])
        .filter(Boolean) as Rect[]
      const el = wrapRef.current
      if (!rects.length || !el) {
        fitView({ padding: 0.12, duration })
        return
      }
      const minX = Math.min(...rects.map((r) => r.x))
      const minY = Math.min(...rects.map((r) => r.y)) - 240
      const maxX = Math.max(...rects.map((r) => r.x + r.w))
      const contentW = maxX - minX
      const narrow = el.clientWidth < 640
      // on a phone, a readable zoom wins over seeing the whole stage; pan or pinch to explore
      const z = narrow ? 0.62 : Math.max(0.45, Math.min(0.9, (Math.max(el.clientWidth, 320) - 48) / contentW))
      setViewport({ x: 24 - minX * z, y: 20 - minY * z, zoom: z }, { duration })
    },
    [fitView, setViewport]
  )

  // the node the camera is following, if any
  const focusRef = useRef<string | null>(null)
  useEffect(() => {
    focusRef.current = flowNodeId && followCamera ? flowNodeId : selectedNodeId
  }, [flowNodeId, followCamera, selectedNodeId])

  // camera for a new view or first paint
  useEffect(() => {
    userMoved.current = false
    // a link or a selection that already points at a node keeps its own framing
    const t = window.setTimeout(() => {
      if (focusRef.current) centerOn(focusRef.current, 0.8, 450)
      else focusStart(layoutMode === 'free' ? 0 : 450)
    }, 140)
    return () => window.clearTimeout(t)
  }, [layoutMode, focusStart, centerOn])

  // selected node
  useEffect(() => {
    if (selectedNodeId) centerOn(selectedNodeId, 0.8, 500)
  }, [selectedNodeId, centerOn])

  // stage picked in the sidebar
  useEffect(() => {
    if (!activeStageId) return
    const r = rectsRef.current[activeStageId]
    if (r) fitBounds({ x: r.x - 40, y: r.y - 40, width: r.w + 80, height: r.h + 80 }, { padding: 0.08, duration: 550 })
  }, [activeStageId, fitBounds])

  // simulator camera
  useEffect(() => {
    if (flowNodeId && followCamera) centerOn(flowNodeId, 0.75, 550)
  }, [flowNodeId, followCamera, centerOn])

  // Docked panels change the canvas width. Keep the focused step centred in what is left.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    let t: number | undefined
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t)
      t = window.setTimeout(() => {
        if (focusRef.current) centerOn(focusRef.current, 0.8, 250)
        else if (!userMoved.current) focusStart(0)
      }, 80)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [centerOn, focusStart])

  useEffect(() => {
    const onFit = () => fitView({ padding: 0.1, duration: 500 })
    window.addEventListener('wf:fit', onFit)
    return () => window.removeEventListener('wf:fit', onFit)
  }, [fitView])

  const handleNodeClick: NodeMouseHandler = (_, node) => {
    if (node.type !== 'stickyGroup') onSelectNode(node.id)
  }

  const minimapNodeColor = (node: Node) => {
    if (node.type === 'stickyGroup') return theme === 'dark' ? '#1a2433' : '#dde3ec'
    if (node.type && MINIMAP_COLORS[node.type]) return MINIMAP_COLORS[node.type]
    return theme === 'dark' ? '#93a1b6' : '#64748b'
  }

  return (
    <div ref={wrapRef} className="relative w-full h-full select-none overflow-hidden" style={{ background: 'var(--bg)' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={handleNodeClick}
        onPaneClick={() => onSelectNode(null)}
        nodesDraggable={layoutMode === 'free'}
        nodesConnectable={false}
        elementsSelectable
        zoomOnDoubleClick={false}
        defaultViewport={{ x: 24, y: 24, zoom: 0.7 }}
        minZoom={0.04}
        maxZoom={2.2}
        onMoveStart={(e) => {
          if (e) userMoved.current = true
        }}
        translateExtent={extent}
        proOptions={{ hideAttribution: true }}
      >
        <LostGuard bounds={bounds} onRecenter={() => focusStart(450)} />
        <Background variant={BackgroundVariant.Dots} gap={28} size={1.4} color={theme === 'dark' ? '#26272c' : '#d3d6dd'} />
        {showMinimap && (
          <MiniMap
            nodeColor={minimapNodeColor}
            nodeStrokeWidth={0}
            nodeBorderRadius={3}
            maskColor={theme === 'dark' ? 'rgba(11,16,23,0.7)' : 'rgba(244,246,249,0.7)'}
            position="bottom-right"
            style={{ width: 168, height: 112, marginBottom: 64 }}
            pannable
            zoomable
          />
        )}
      </ReactFlow>

      <ControlsBar
        onZoomIn={() => zoomIn({ duration: 250 })}
        onZoomOut={() => zoomOut({ duration: 250 })}
        onFitView={() => fitView({ padding: 0.1, duration: 500 })}
        onResetLayout={() => {
          onResetLayout()
          window.setTimeout(() => focusStart(450), 120)
        }}
        layoutMode={layoutMode}
        onChangeLayoutMode={onChangeLayoutMode}
        showMinimap={showMinimap}
        onToggleMinimap={() => setShowMinimap((v) => !v)}
        showAux={showAux}
        onToggleAux={onToggleAux}
        resilience={resilience}
        onToggleResilience={onToggleResilience}
        live={live}
        onToggleLive={onToggleLive}
        flowOpen={flowOpen}
        onToggleFlow={onToggleFlow}
      />
    </div>
  )
}

/** Shows a way back when the diagram has been panned or zoomed out of view. */
const LostGuard: React.FC<{ bounds: { minX: number; minY: number; maxX: number; maxY: number }; onRecenter: () => void }> = ({ bounds, onRecenter }) => {
  const lost = useStore((s) => {
    const [tx, ty, z] = s.transform
    const vx0 = -tx / z
    const vy0 = -ty / z
    const vx1 = vx0 + s.width / z
    const vy1 = vy0 + s.height / z
    // how much of the viewport overlaps the diagram
    const ox = Math.max(0, Math.min(vx1, bounds.maxX) - Math.max(vx0, bounds.minX))
    const oy = Math.max(0, Math.min(vy1, bounds.maxY) - Math.max(vy0, bounds.minY))
    return ox < 40 || oy < 40
  })
  if (!lost) return null
  return (
    <div className="absolute left-1/2 top-4 -translate-x-1/2 z-30">
      <button className="btn btn--signal" onClick={onRecenter}>
        <Locate size={14} aria-hidden /> Back to the diagram
      </button>
    </div>
  )
}
