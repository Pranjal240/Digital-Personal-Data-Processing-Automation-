/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * One cell per stage, always visible. Shows where you are in the pipeline and, while a run plays,
 * which stage the run is in. Click a cell to zoom to that stage.
 */

import React, { useMemo } from 'react'
import { STAGE_ORDER } from '../../utils/layout'
import { GRAPH_INDEX, STAGE_STATS } from '../../utils/graphData'
import type { StageInfo } from '../../types/workflow'
import type { FlowNodeState } from '../../hooks/useFlowSimulation'

interface Props {
  stages: StageInfo[]
  activeStageId: string | null
  onSelectStage: (id: string | null) => void
  nodeState: Map<string, { state: FlowNodeState; visits: number }>
}

const TITLES: Record<string, string> = {
  'stage-01': 'Intake',
  'stage-02': 'Extraction',
  'stage-03': 'Orchestrate',
  'stage-04': 'Doc + Data ID',
  'stage-05': 'RoPA',
  'stage-06': 'Data flow',
  'stage-07': 'DPDP map',
  'stage-08': 'Risk',
  'stage-09': 'QA loop',
  'stage-09b': 'Diagrams',
  'stage-10': 'Human gate',
  'stage-11': 'Reports',
  'stage-12': 'Errors',
}

export const PipelineStrip: React.FC<Props> = ({ activeStageId, onSelectStage, nodeState }) => {
  const stageState = useMemo(() => {
    const m = new Map<string, string>()
    const rank: Record<string, number> = { active: 5, waiting: 5, failed: 4, recovered: 3, done: 2, used: 1, idle: 0 }
    nodeState.forEach((v, id) => {
      const sid = GRAPH_INDEX.stageOf(id)
      const cur = m.get(sid)
      if (!cur || (rank[v.state] ?? 0) > (rank[cur] ?? 0)) m.set(sid, v.state)
    })
    return m
  }, [nodeState])

  return (
    <nav className="pstrip no-scrollbar" aria-label="Pipeline stages">
      {STAGE_ORDER.map((id) => {
        const s = stageState.get(id)
        const state = s === 'active' || s === 'waiting' ? 'active' : s === 'failed' ? 'failed' : s === 'recovered' ? 'recovered' : s === 'done' || s === 'used' ? 'done' : 'idle'
        const no = id.replace('stage-', '').toUpperCase()
        return (
          <button
            key={id}
            className="pstrip__cell"
            data-state={state}
            data-focus={activeStageId === id ? 'true' : undefined}
            style={{ ['--st' as string]: `var(--st-${id.replace('stage-', '')})` }}
            onClick={() => onSelectStage(activeStageId === id ? null : id)}
            aria-pressed={activeStageId === id}
            title={`${no} ${TITLES[id]}: ${STAGE_STATS[id]?.nodes ?? 0} nodes`}
          >
            <span className="pstrip__no mono block text-[10px] font-bold tracking-wider">
              {no}
            </span>
            <span className="block text-[12px] font-semibold mt-0.5 whitespace-nowrap">{TITLES[id]}</span>
          </button>
        )
      })}
    </nav>
  )
}
