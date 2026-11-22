/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildScenario, SCENARIOS, type FlowStep, type ScenarioMeta } from '../utils/flowScenarios'
import { GRAPH_INDEX } from '../utils/graphData'

export type FlowNodeState = 'idle' | 'active' | 'done' | 'failed' | 'recovered' | 'waiting' | 'used'
export type FlowEdgeState = 'active' | 'done' | 'failed' | 'recovered'

export const SPEEDS = [0.5, 1, 2, 4] as const
const BASE_MS = 1800
const WAIT_MS = 2600

export interface FlowSimulation {
  isOpen: boolean
  open: () => void
  close: () => void
  scenario: ScenarioMeta
  scenarios: ScenarioMeta[]
  setScenario: (id: string) => void
  outage: boolean
  setOutage: (v: boolean) => void
  steps: FlowStep[]
  warnings: string[]
  index: number
  playing: boolean
  finished: boolean
  speed: number
  setSpeed: (v: number) => void
  follow: boolean
  setFollow: (v: boolean) => void
  stepMs: number
  current: FlowStep | null
  started: boolean
  play: () => void
  pause: () => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  restart: () => void
  stop: () => void
  seek: (i: number) => void
  runFromNode: (nodeId: string) => void
  nodeState: Map<string, { state: FlowNodeState; visits: number }>
  edgeState: Map<string, FlowEdgeState>
}

const ALL = SCENARIOS.map((s) => ({ meta: s }))

export function useFlowSimulation(): FlowSimulation {
  const [isOpen, setIsOpen] = useState(false)
  const [scenarioId, setScenarioId] = useState('happy')
  const [outage, setOutageState] = useState(false)
  const [index, setIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [follow, setFollow] = useState(true)

  const scenario = useMemo(() => SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0], [scenarioId])

  const built = useMemo(() => buildScenario(scenarioId, GRAPH_INDEX, { outage }), [scenarioId, outage])
  const steps = built.steps

  useEffect(() => {
    if (import.meta.env.DEV && built.warnings.length) {
      console.warn('[flow]', scenarioId, built.warnings)
    }
  }, [built, scenarioId])

  const current = index >= 0 && index < steps.length ? steps[index] : null
  const finished = index >= steps.length - 1 && index >= 0 && !playing
  const stepMs = (current?.status === 'wait' ? WAIT_MS : BASE_MS) / speed

  // auto advance
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    window.clearTimeout(timer.current)
    if (!playing) return
    timer.current = window.setTimeout(() => {
      if (index >= steps.length - 1) setPlaying(false)
      else setIndex(index + 1)
    }, stepMs)
    return () => window.clearTimeout(timer.current)
  }, [playing, index, steps.length, stepMs])

  const open = useCallback(() => setIsOpen(true), [])
  const stop = useCallback(() => {
    setPlaying(false)
    setIndex(-1)
  }, [])
  const close = useCallback(() => {
    setIsOpen(false)
    setPlaying(false)
    setIndex(-1)
  }, [])

  const setScenario = useCallback((id: string) => {
    const meta = SCENARIOS.find((s) => s.id === id)
    setScenarioId(id)
    setOutageState(!!meta?.outage)
    setIndex(-1)
    setPlaying(false)
  }, [])

  const setOutage = useCallback((v: boolean) => {
    setOutageState(v)
    setIndex(-1)
    setPlaying(false)
  }, [])

  const play = useCallback(() => {
    setIsOpen(true)
    setIndex((i) => (i < 0 || i >= steps.length - 1 ? 0 : i))
    setPlaying(true)
  }, [steps.length])
  const pause = useCallback(() => setPlaying(false), [])
  const togglePlay = useCallback(() => (playing ? pause() : play()), [playing, pause, play])
  const next = useCallback(() => {
    setPlaying(false)
    setIndex((i) => Math.min(i + 1, steps.length - 1))
  }, [steps.length])
  const prev = useCallback(() => {
    setPlaying(false)
    setIndex((i) => Math.max(i - 1, 0))
  }, [])
  const restart = useCallback(() => {
    setIndex(0)
    setPlaying(true)
  }, [])
  const seek = useCallback(
    (i: number) => {
      setPlaying(false)
      setIndex(Math.max(0, Math.min(i, steps.length - 1)))
    },
    [steps.length]
  )

  // start a run at a chosen node: first scenario that visits it
  const runFromNode = useCallback((nodeId: string) => {
    for (const { meta } of ALL) {
      const res = buildScenario(meta.id, GRAPH_INDEX, { outage: !!meta.outage })
      const at = res.steps.findIndex((s) => s.nodeId === nodeId || s.parallelIds.includes(nodeId))
      if (at >= 0) {
        setScenarioId(meta.id)
        setOutageState(!!meta.outage)
        setIsOpen(true)
        setIndex(at)
        setPlaying(true)
        return
      }
    }
  }, [])

  const { nodeState, edgeState } = useMemo(() => {
    const ns = new Map<string, { state: FlowNodeState; visits: number }>()
    const es = new Map<string, FlowEdgeState>()
    if (index < 0) return { nodeState: ns, edgeState: es }

    const put = (id: string, state: FlowNodeState, visits = 0) => {
      const prev = ns.get(id)
      ns.set(id, { state, visits: Math.max(prev?.visits ?? 0, visits) })
    }

    for (let i = 0; i <= Math.min(index, steps.length - 1); i++) {
      const s = steps[i]
      const live = i === index
      const base: FlowNodeState =
        s.status === 'fail' || s.status === 'error-end'
          ? 'failed'
          : s.status === 'recover'
          ? 'recovered'
          : s.status === 'wait' && live
          ? 'waiting'
          : live && s.status === 'run'
          ? 'active'
          : 'done'

      s.supportIds.forEach((id) => {
        if (!ns.has(id) || ns.get(id)!.state === 'idle') put(id, 'used', 1)
      })
      // a failed primary model stays marked when the fallback agent takes over
      put(s.nodeId, base, s.visit)
      s.parallelIds.forEach((id) => put(id, live ? 'active' : 'done', 1))
      s.edgeIds.forEach((id) => {
        const st: FlowEdgeState = live
          ? 'active'
          : s.status === 'recover'
          ? 'recovered'
          : 'done'
        es.set(id, st)
      })
      if (s.status === 'recover' && !live) {
        // wire into the fallback stays amber
        s.edgeIds.forEach((id) => es.set(id, 'recovered'))
      }
    }
    // the live step wins over older visits of the same node
    const live = steps[index]
    if (live) {
      const liveState: FlowNodeState =
        live.status === 'fail' || live.status === 'error-end'
          ? 'failed'
          : live.status === 'recover'
          ? 'recovered'
          : live.status === 'wait'
          ? 'waiting'
          : live.status === 'end'
          ? 'done'
          : 'active'
      put(live.nodeId, liveState, live.visit)
      // support nodes for fallback agents must show as used, not the failed primary's models
    }
    return { nodeState: ns, edgeState: es }
  }, [index, steps])

  return {
    isOpen,
    open,
    close,
    scenario,
    scenarios: SCENARIOS,
    setScenario,
    outage,
    setOutage,
    steps,
    warnings: built.warnings,
    index,
    playing,
    finished,
    speed,
    setSpeed,
    follow,
    setFollow,
    stepMs,
    current,
    started: index >= 0,
    play,
    pause,
    togglePlay,
    next,
    prev,
    restart,
    stop,
    seek,
    runFromNode,
    nodeState,
    edgeState,
  }
}
