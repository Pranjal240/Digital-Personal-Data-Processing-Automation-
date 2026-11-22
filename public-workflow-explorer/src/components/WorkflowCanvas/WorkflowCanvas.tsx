/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useState, useCallback, useEffect, useRef } from 'react'
import {
  ReactFlow,
  Background,
  MiniMap,
  useReactFlow,
  BackgroundVariant,
  type Node,
  type Edge,
  type NodeMouseHandler,
  type NodeChange,
} from '@xyflow/react'
import { AgentNode } from './nodes/AgentNode'
import { ModelNode } from './nodes/ModelNode'
import { ToolNode } from './nodes/ToolNode'
import { MemoryNode } from './nodes/MemoryNode'
import { GenericNode } from './nodes/GenericNode'
import { StickyGroupNode } from './nodes/StickyGroupNode'
import { CustomWorkflowEdge } from './edges/CustomWorkflowEdge'
import { ControlsBar } from './ControlsBar'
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
  flowOpen: boolean
  onToggleFlow: () => void
  /** Node the simulator is on right now. */
  flowNodeId: string | null
  followCamera: boolean
}

const nodeTypes = {
  agent: AgentNode,
  model: ModelNode,
  tool: ToolNode,
  memory: MemoryNode,
  generic: GenericNode,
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
  flowOpen,
  onToggleFlow,
  flowNodeId,
  followCamera,
}) => {
  const { zoomIn, zoomOut, fitView, fitBounds, setCenter, setViewport, getZoom } = useReactFlow()
  const [showMinimap, setShowMinimap] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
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
      const rects = STAGE_ORDER.slice(0, 2)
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
      const z = Math.max(0.42, Math.min(0.85, (el.clientWidth - 48) / contentW))
      setViewport({ x: 24 - minX * z, y: 20 - minY * z, zoom: z }, { duration })
    },
    [fitView, setViewport]
  )

  // camera for a new view or first paint
  useEffect(() => {
    const t = window.setTimeout(() => focusStart(layoutMode === 'free' ? 0 : 450), 140)
    return () => window.clearTimeout(t)
  }, [layoutMode, focusStart])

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
  const focusRef = useRef<string | null>(null)
  useEffect(() => {
    focusRef.current = flowNodeId && followCamera ? flowNodeId : selectedNodeId
  }, [flowNodeId, followCamera, selectedNodeId])
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    let t: number | undefined
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t)
      t = window.setTimeout(() => {
        if (focusRef.current) centerOn(focusRef.current, 0.8, 250)
      }, 80)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
    }
  }, [centerOn])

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
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={28} size={1.4} color={theme === 'dark' ? '#2a384d' : '#c3ccd9'} />
        {showMinimap && (
          <MiniMap
            nodeColor={minimapNodeColor}
            nodeStrokeWidth={0}
            nodeBorderRadius={3}
            maskColor={theme === 'dark' ? 'rgba(11,16,23,0.7)' : 'rgba(244,246,249,0.7)'}
            position="top-right"
            style={{ width: 168, height: 112 }}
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
        flowOpen={flowOpen}
        onToggleFlow={onToggleFlow}
      />
    </div>
  )
}
