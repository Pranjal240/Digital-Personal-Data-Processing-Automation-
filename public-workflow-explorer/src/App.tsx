/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import { useState, useMemo, useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Navbar } from './components/Navbar/Navbar'
import { FramerSidebar } from './components/Sidebar/FramerSidebar'
import { WorkflowCanvas } from './components/WorkflowCanvas/WorkflowCanvas'
import { NodeDetailsDrawer } from './components/NodeDetails/NodeDetailsDrawer'
import { AgentExplorerModal } from './components/AgentExplorer/AgentExplorerModal'
import { OverviewModal } from './components/Overview/OverviewModal'
import { TechnologyStackModal } from './components/TechnologyStack/TechnologyStackModal'
import { FlowButton } from './components/ui/FlowButton'
import { FlowPanel } from './components/Flow/FlowPanel'
import { WorkflowActionsContext } from './components/WorkflowCanvas/WorkflowActionsContext'
import { Info, X, GitFork } from 'lucide-react'

import agentsDataRaw from './data/agents.json'
import stagesDataRaw from './data/stages.json'
import statsDataRaw from './data/stats.json'

import type { AgentInfo, StageInfo, StatsInfo } from './types/workflow'
import { useWorkflowGraph } from './hooks/useWorkflowGraph'
import { useFlowSimulation } from './hooks/useFlowSimulation'

const agentsData = agentsDataRaw as AgentInfo[]
const stagesData = stagesDataRaw as StageInfo[]
const statsData = statsDataRaw as unknown as StatsInfo

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches))
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return matches
}

function WorkflowExplorerApp() {
  const sim = useFlowSimulation()

  const flowOverlay = useMemo(
    () => ({ active: sim.started, nodeState: sim.nodeState, edgeState: sim.edgeState, stepMs: sim.stepMs }),
    [sim.started, sim.nodeState, sim.edgeState, sim.stepMs]
  )

  const {
    nodes,
    edges,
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
    idToNode,
    stageRects,
    showAux,
    setShowAux,
    traceMode,
    setTraceMode,
    connectedInbound,
    connectedOutbound,
  } = useWorkflowGraph(flowOverlay)

  // UI state
  const [isOverviewOpen, setIsOverviewOpen] = useState(false)
  const [isTechStackOpen, setIsTechStackOpen] = useState(false)
  const [isAgentExplorerOpen, setIsAgentExplorerOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showBanner, setShowBanner] = useState(true)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  // Default to light theme on load (Day mode), with user-toggled persistence
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('dpdp_theme_v2')
      if (saved === 'dark' || saved === 'light') return saved
      return 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('dpdp_theme_v2', theme)
    } catch {}

    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.setAttribute('data-theme', 'dark')
      root.style.colorScheme = 'dark'
      document.body.style.backgroundColor = '#080c14'
      document.body.style.color = '#f1f5f9'
    } else {
      root.classList.remove('dark')
      root.setAttribute('data-theme', 'light')
      root.style.colorScheme = 'light'
      document.body.style.backgroundColor = '#f8fafc'
      document.body.style.color = '#0f172a'
    }
  }, [theme])

  // Selected agent identifier if selected node is an agent
  const selectedAgentId = useMemo(() => {
    if (!selectedNode) return null
    return selectedNode._meta.agentId
  }, [selectedNode])

  // Wide screens can dock the flow panel and the details panel together; narrower ones show one at a time.
  const isWide = useMediaQuery('(min-width: 1536px)')
  const showFlowPanel = sim.isOpen && (isWide || !selectedNode)

  const handleRunFromNode = (id: string) => {
    sim.runFromNode(id)
    if (!isWide) selectNode(null)
  }

  const runFromNodeRef = sim.runFromNode
  const actions = useMemo(
    () => ({
      traceMode,
      setTraceMode,
      runFromNode: (id: string) => {
        runFromNodeRef(id)
        if (!isWide) selectNode(null)
      },
    }),
    [traceMode, setTraceMode, isWide, runFromNodeRef, selectNode]
  )

  // Fullscreen handler
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {})
      setIsFullscreen(true)
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {})
        setIsFullscreen(false)
      }
    }
  }

  // Download Sanitized Workflow JSON
  const handleDownloadWorkflow = () => {
    const link = document.createElement('a')
    link.href = './sanitized_workflow.json'
    link.download = 'dpdp_sanitized_workflow.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className={`w-screen h-screen flex flex-col overflow-hidden ${theme === 'dark' ? 'bg-[#0b0f19] text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {/* Top Navbar */}
      <Navbar
        onOpenOverview={() => setIsOverviewOpen(true)}
        onOpenTechStack={() => setIsTechStackOpen(true)}
        onOpenAgentExplorer={() => setIsAgentExplorerOpen(true)}
        onToggleSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        isSidebarOpen={isMobileSidebarOpen}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onDownloadWorkflow={handleDownloadWorkflow}
      />

      {/* Main Layout Body */}
      <div className="flex-1 min-h-0 relative flex flex-col lg:flex-row overflow-hidden">
        {/* Left Expandable Rail Sidebar */}
        <FramerSidebar
          agents={agentsData}
          stages={stagesData}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          activeStageId={activeStageId}
          onSelectStage={setActiveStageId}
          onFocusAgent={focusAgent}
          selectedAgentId={selectedAgentId}
          isMobileOpen={isMobileSidebarOpen}
          onToggleMobileOpen={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          onOpenOverview={() => setIsOverviewOpen(true)}
          onOpenTechStack={() => setIsTechStackOpen(true)}
          onOpenAgentExplorer={() => setIsAgentExplorerOpen(true)}
          onDownloadWorkflow={handleDownloadWorkflow}
        />

        <main className="flex-1 min-w-0 min-h-0 ml-0 md:ml-16 relative flex flex-col lg:flex-row">
          {showFlowPanel && (
            <FlowPanel sim={sim} idToNode={idToNode} agents={agentsData} onSelectNode={selectNode} />
          )}

          {/* Center interactive graph */}
          <div className="flex-1 min-w-0 min-h-0 relative flex flex-col order-1 lg:order-2">
            {showBanner && (
              <div className={`relative z-20 ${sim.isOpen ? 'max-lg:hidden' : ''} mx-2 sm:mx-4 mt-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs`}>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--trace-self)] shrink-0">
                    <Info className="w-4 h-4" aria-hidden />
                  </div>
                  <p className="leading-snug text-[11px] sm:text-xs min-w-0" style={{ color: 'var(--text-2)' }}>
                    <strong style={{ color: 'var(--text)' }}>Interactive architecture explorer.</strong>{' '}
                    <span className="hidden sm:inline">
                      Click any step to see the path before and after it. Press Flow to watch a run, including the ways it can fail.
                    </span>
                    <span className="inline sm:hidden">Click a step to trace its path. Press Flow to watch a run.</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <FlowButton
                    text="Backend setup"
                    icon={GitFork}
                    size="sm"
                    variant="accent"
                    href="https://github.com/Pranjal240/Digital-Personal-Data-Processing-Automation-"
                    target="_blank"
                    rel="noreferrer"
                  />
                  <button
                    onClick={() => setShowBanner(false)}
                    className="wf-btn wf-btn--icon wf-btn--sm"
                    aria-label="Dismiss notice"
                    title="Dismiss notice"
                  >
                    <X className="w-4 h-4" aria-hidden />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-0 relative overflow-hidden">
              <WorkflowActionsContext.Provider value={actions}>
                <WorkflowCanvas
                  nodes={nodes}
                  edges={edges}
                  onNodesChange={onNodesChange}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={selectNode}
                  layoutMode={layoutMode}
                  onChangeLayoutMode={setLayoutMode}
                  onResetLayout={resetLayout}
                  theme={theme}
                  activeStageId={activeStageId}
                  stageRects={stageRects}
                  showAux={showAux}
                  onToggleAux={() => setShowAux(!showAux)}
                  flowOpen={sim.isOpen}
                  onToggleFlow={() => {
                    if (sim.isOpen) sim.close()
                    else {
                      sim.open()
                      if (!isWide) selectNode(null)
                    }
                  }}
                  flowNodeId={sim.current?.nodeId ?? null}
                  followCamera={sim.follow && sim.started}
                />
              </WorkflowActionsContext.Provider>
            </div>
          </div>
        </main>

        {/* Right node details, docked */}
        <NodeDetailsDrawer
          node={selectedNode}
          onClose={() => selectNode(null)}
          agents={agentsData}
          stages={stagesData}
          idToNode={idToNode}
          connectedInbound={connectedInbound}
          connectedOutbound={connectedOutbound}
          onSelectNode={selectNode}
          traceMode={traceMode}
          onSetTraceMode={setTraceMode}
          onRunFromHere={handleRunFromNode}
        />
      </div>

      {/* Modals */}
      <AgentExplorerModal
        isOpen={isAgentExplorerOpen}
        onClose={() => setIsAgentExplorerOpen(false)}
        agents={agentsData}
        onSelectAgent={focusAgent}
      />

      <OverviewModal
        isOpen={isOverviewOpen}
        onClose={() => setIsOverviewOpen(false)}
        stats={statsData}
        stages={stagesData}
      />

      <TechnologyStackModal
        isOpen={isTechStackOpen}
        onClose={() => setIsTechStackOpen(false)}
      />
    </div>
  )
}

export default function App() {
  return (
    <ReactFlowProvider>
      <WorkflowExplorerApp />
    </ReactFlowProvider>
  )
}
