/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { TopBar } from './components/Navbar/TopBar'
import { ExplorerSidebar } from './components/Sidebar/ExplorerSidebar'
import { WorkflowCanvas } from './components/WorkflowCanvas/WorkflowCanvas'
import { NodeDetailsDrawer } from './components/NodeDetails/NodeDetailsDrawer'
import { AgentExplorerModal } from './components/AgentExplorer/AgentExplorerModal'
import { OverviewModal } from './components/Overview/OverviewModal'
import { TechnologyStackModal } from './components/TechnologyStack/TechnologyStackModal'
import { FlowPanel } from './components/Flow/FlowDock'
import { PipelineStrip } from './components/Flow/PipelineStrip'
import { CommandPalette, type PaletteItem } from './components/Palette/CommandPalette'
import { HelpDialog } from './components/Palette/HelpDialog'
import { WorkflowActionsContext } from './components/WorkflowCanvas/WorkflowActionsContext'

import agentsDataRaw from './data/agents.json'
import stagesDataRaw from './data/stages.json'
import statsDataRaw from './data/stats.json'

import type { AgentInfo, StageInfo, StatsInfo } from './types/workflow'
import { useWorkflowGraph } from './hooks/useWorkflowGraph'
import { useFlowSimulation } from './hooks/useFlowSimulation'
import { STAGE_ORDER, type LayoutMode } from './utils/layout'
import { GRAPH_INDEX, idFromCode, nodeCode, workflowData } from './utils/graphData'

const agentsData = agentsDataRaw as AgentInfo[]
const stagesData = stagesDataRaw as StageInfo[]
const statsData = statsDataRaw as unknown as StatsInfo

const VIEWS: LayoutMode[] = ['vertical', 'horizontal', 'native', 'free']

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

  const g = useWorkflowGraph(flowOverlay)
  const { selectedNode, selectedNodeId, selectNode } = g

  // UI state
  const [isOverviewOpen, setIsOverviewOpen] = useState(false)
  const [isTechStackOpen, setIsTechStackOpen] = useState(false)
  const [isAgentExplorerOpen, setIsAgentExplorerOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('dpdp_theme_v3')
      if (saved === 'dark' || saved === 'light') return saved
      return 'light'
    } catch {
      return 'light'
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('dpdp_theme_v3', theme)
    } catch {
      /* storage can be blocked */
    }
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.setAttribute('data-theme', theme)
  }, [theme])

  const selectedAgentId = selectedNode?._meta.agentId ?? null

  // Wide screens can dock the flow panel and the details panel together; narrower ones show one at a time.
  const isWide = useMediaQuery('(min-width: 1536px)')
  const showFlowPanel = sim.isOpen && (isWide || !selectedNode)

  const runFrom = useCallback(
    (id: string) => {
      sim.runFromNode(id)
      if (!isWide) selectNode(null)
    },
    [sim, isWide, selectNode]
  )

  const runStage = useCallback(
    (stageId: string) => {
      const first = workflowData.nodes.find(
        (n) => n._meta.stage.id === stageId && !['stickyNote', 'model', 'tool', 'memory'].includes(n._meta.category) && !n.name.toLowerCase().startsWith('fallback')
      )
      if (first) runFrom(first.id)
    },
    [runFrom]
  )

  const actions = useMemo(
    () => ({
      traceMode: g.traceMode,
      setTraceMode: g.setTraceMode,
      runFromNode: runFrom,
      runStage,
      focusStage: (id: string) => g.setActiveStageId(id),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g.traceMode, g.setTraceMode, runFrom, runStage, g.setActiveStageId]
  )

  const toggleFlow = useCallback(() => {
    if (sim.isOpen) sim.close()
    else {
      sim.open()
      if (!isWide) selectNode(null)
    }
  }, [sim, isWide, selectNode])

  // ---- deep links: #v=vertical&n=04.07&s=qa&i=5 ------------------------------------------------
  const linkReady = useRef(false)
  const { setLayoutMode } = g
  useEffect(() => {
    const apply = () => {
      const p = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const v = p.get('v') as LayoutMode | null
      if (v && VIEWS.includes(v)) setLayoutMode(v)
      const n = p.get('n')
      const s = p.get('s')
      // a link that starts a run shows the simulator, not the details panel
      const id = n && !s ? idFromCode(n) : undefined
      if (id) selectNode(id)
      if (s) {
        sim.setScenario(s)
        sim.open()
        if (p.has('i')) {
          const i = Number(p.get('i'))
          if (Number.isFinite(i)) window.setTimeout(() => sim.seek(i), 0)
        }
      }
    }
    apply()
    // start writing the URL only after the state from the link has been applied
    const ready = window.setTimeout(() => {
      linkReady.current = true
    }, 0)
    window.addEventListener('hashchange', apply)
    return () => {
      window.clearTimeout(ready)
      window.removeEventListener('hashchange', apply)
    }
    // links are applied on load and whenever the hash is edited by hand
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!linkReady.current) return
    const p = new URLSearchParams()
    p.set('v', g.layoutMode)
    if (selectedNodeId) p.set('n', nodeCode(selectedNodeId))
    if (sim.isOpen) p.set('s', sim.scenario.id)
    if (sim.isOpen && sim.started) p.set('i', String(sim.index))
    try {
      window.history.replaceState(null, '', `#${p.toString()}`)
    } catch {
      /* sandboxed frames can block history */
    }
  }, [g.layoutMode, selectedNodeId, sim.isOpen, sim.scenario.id, sim.started, sim.index])

  const copyLink = useCallback(() => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {})
  }, [])

  // ---- keyboard ----------------------------------------------------------------------------------
  const live = useRef({ sim, g, toggleFlow, paletteOpen, helpOpen, sidebarOpen })
  useEffect(() => {
    live.current = { sim, g, toggleFlow, paletteOpen, helpOpen, sidebarOpen }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { sim: s, g: gr, toggleFlow: tf, paletteOpen: po, helpOpen: ho, sidebarOpen: so } = live.current
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
        return
      }
      if (po) return
      if (e.key === 'Escape') {
        if (ho) setHelpOpen(false)
        else if (so) setSidebarOpen(false)
        else if (gr.selectedNodeId) gr.selectNode(null)
        else if (s.isOpen) s.close()
        return
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return

      switch (e.key) {
        case '/':
          e.preventDefault()
          setPaletteOpen(true)
          break
        case '?':
          setHelpOpen(true)
          break
        case 'f':
        case 'F':
          tf()
          break
        case ' ':
          if (s.isOpen) {
            e.preventDefault()
            s.togglePlay()
          }
          break
        case 'ArrowRight':
          if (s.isOpen && s.started) s.next()
          break
        case 'ArrowLeft':
          if (s.isOpen && s.started) s.prev()
          break
        case '1':
        case '2':
        case '3':
        case '4':
          gr.setLayoutMode(VIEWS[Number(e.key) - 1])
          break
        case 'l':
        case 'L':
          gr.setShowAux(!gr.showAux)
          break
        case 'r':
        case 'R':
          gr.setResilience(!gr.resilience)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---- command palette items ---------------------------------------------------------------------
  const paletteItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = []
    const act = (id: string, label: string, run: () => void, hint?: string, keywords?: string) =>
      items.push({ id: `a:${id}`, group: 'Actions', label, run, hint, keywords })

    act('flow', 'Open the flow simulator', () => (sim.isOpen ? null : toggleFlow()), 'F', 'play run simulate')
    act('play', 'Play or pause the run', () => sim.togglePlay(), 'Space')
    ;(['vertical', 'horizontal', 'native', 'free'] as LayoutMode[]).forEach((m, i) =>
      act(`view-${m}`, `View: ${m === 'native' ? 'authored' : m}`, () => g.setLayoutMode(m), String(i + 1), 'layout')
    )
    act('loops', 'Toggle loop and shared wires', () => g.setShowAux(!g.showAux), 'L')
    act('guards', 'Toggle resilience view (retries and error outputs)', () => g.setResilience(!g.resilience), 'R', 'guards retry')
    act('fit', 'Fit the whole diagram', () => window.dispatchEvent(new Event('wf:fit')))
    act('theme', theme === 'dark' ? 'Switch to day theme' : 'Switch to night theme', () => setTheme(theme === 'dark' ? 'light' : 'dark'), undefined, 'dark light')
    act('copy', 'Copy a link to this exact view', copyLink, undefined, 'share url')
    act('overview', 'Open the system overview', () => setIsOverviewOpen(true))
    act('agents', 'Open the agent library', () => setIsAgentExplorerOpen(true))
    act('stack', 'Open the technology stack', () => setIsTechStackOpen(true))
    act('help', 'Shortcuts and legend', () => setHelpOpen(true), '?')

    sim.scenarios.forEach((s) =>
      items.push({
        id: `s:${s.id}`,
        group: 'Scenarios',
        label: s.title,
        hint: s.tone === 'ok' ? 'ok' : s.tone === 'warn' ? 'recovers' : 'fails',
        keywords: s.tagline,
        run: () => {
          sim.setScenario(s.id)
          sim.open()
          if (!isWide) selectNode(null)
          window.setTimeout(() => sim.play(), 0)
        },
      })
    )

    STAGE_ORDER.forEach((id) => {
      const st = stagesData.find((x) => x.id === id)
      items.push({
        id: `g:${id}`,
        group: 'Stages',
        label: `${id.replace('stage-', '').toUpperCase()}  ${st ? st.title : id}`,
        run: () => g.setActiveStageId(id),
        keywords: st?.description,
      })
    })

    agentsData.forEach((a) =>
      items.push({ id: `p:${a.id}`, group: 'Agents', label: a.name, hint: a.id, keywords: `${a.title} ${a.responsibility}`, run: () => g.focusAgent(a.id) })
    )

    workflowData.nodes.forEach((n) => {
      if (n._meta.category === 'stickyNote') return
      items.push({
        id: `n:${n.id}`,
        group: 'Nodes',
        label: n.name,
        hint: nodeCode(n.id),
        keywords: `${n.type} ${n._meta.stage.name}`,
        run: () => selectNode(n.id),
      })
    })
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim, theme, g.showAux, g.resilience, isWide, toggleFlow, copyLink, selectNode])

  // ---- misc handlers -----------------------------------------------------------------------------
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {})
      setIsFullscreen(true)
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {})
      setIsFullscreen(false)
    }
  }

  const handleDownloadWorkflow = () => {
    const link = document.createElement('a')
    link.href = './sanitized_workflow.json'
    link.download = 'dpdp_sanitized_workflow.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  void GRAPH_INDEX

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
      <TopBar
        onOpenOverview={() => setIsOverviewOpen(true)}
        onOpenTechStack={() => setIsTechStackOpen(true)}
        onOpenAgentExplorer={() => setIsAgentExplorerOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onDownloadWorkflow={handleDownloadWorkflow}
      />

      <PipelineStrip stages={stagesData} activeStageId={g.activeStageId} onSelectStage={g.setActiveStageId} nodeState={sim.nodeState} />

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 relative flex">
          <ExplorerSidebar
            agents={agentsData}
            stages={stagesData}
            searchQuery={g.searchQuery}
            onSearchChange={g.setSearchQuery}
            activeCategory={g.activeCategory}
            onSelectCategory={g.setActiveCategory}
            activeStageId={g.activeStageId}
            onSelectStage={g.setActiveStageId}
            onFocusAgent={g.focusAgent}
            selectedAgentId={selectedAgentId}
            open={sidebarOpen}
            onToggle={() => setSidebarOpen((v) => !v)}
          />

          <main className="flex-1 min-w-0 min-h-0 relative flex flex-col lg:flex-row">
            {showFlowPanel && <FlowPanel sim={sim} idToNode={g.idToNode} agents={agentsData} onSelectNode={selectNode} />}

            <div className="flex-1 min-w-0 min-h-0 relative order-1 lg:order-2">
              <WorkflowActionsContext.Provider value={actions}>
                <WorkflowCanvas
                  nodes={g.nodes}
                  edges={g.edges}
                  onNodesChange={g.onNodesChange}
                  selectedNodeId={selectedNodeId}
                  onSelectNode={selectNode}
                  layoutMode={g.layoutMode}
                  onChangeLayoutMode={g.setLayoutMode}
                  onResetLayout={g.resetLayout}
                  theme={theme}
                  activeStageId={g.activeStageId}
                  stageRects={g.stageRects}
                  showAux={g.showAux}
                  onToggleAux={() => g.setShowAux(!g.showAux)}
                  resilience={g.resilience}
                  onToggleResilience={() => g.setResilience(!g.resilience)}
                  live={g.live}
                  onToggleLive={() => g.setLive(!g.live)}
                  flowOpen={sim.isOpen}
                  onToggleFlow={toggleFlow}
                  flowNodeId={sim.current?.nodeId ?? null}
                  followCamera={sim.follow && sim.started}
                />
              </WorkflowActionsContext.Provider>
            </div>
          </main>
        </div>

        <NodeDetailsDrawer
          node={selectedNode}
          onClose={() => selectNode(null)}
          agents={agentsData}
          stages={stagesData}
          idToNode={g.idToNode}
          connectedInbound={g.connectedInbound}
          connectedOutbound={g.connectedOutbound}
          onSelectNode={selectNode}
          traceMode={g.traceMode}
          onSetTraceMode={g.setTraceMode}
          onRunFromHere={runFrom}
        />
      </div>

      <AgentExplorerModal isOpen={isAgentExplorerOpen} onClose={() => setIsAgentExplorerOpen(false)} agents={agentsData} onSelectAgent={g.focusAgent} />
      <OverviewModal isOpen={isOverviewOpen} onClose={() => setIsOverviewOpen(false)} stats={statsData} stages={stagesData} />
      <TechnologyStackModal isOpen={isTechStackOpen} onClose={() => setIsTechStackOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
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
