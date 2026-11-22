/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Play, Crosshair } from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'
import { STAGE_STATS, BASE_EDGES, workflowData } from '../../../utils/graphData'
import { useWorkflowActions } from '../WorkflowActionsContext'
import { Logo } from '../../brand/Logo'

interface StickyData {
  raw: WorkflowNode
  width?: number
  height?: number
  activeStage?: boolean
}

export const StickyGroupNode: React.FC<{ data: StickyData }> = memo(({ data }) => {
  const { raw } = data
  const { runStage, focusStage } = useWorkflowActions()
  const params = raw.parameters || {}
  const width = data.width || params.width || 1800
  const height = data.height || params.height || 400
  const content: string = params.content || ''
  const isMaster = raw.name.includes('Master Overview')
  const sid = raw._meta.stage.id

  const lines = content.split('\n').filter((l) => l.trim().length)
  const first = (lines[0] || raw.name).replace(/^#+\s*/, '').replace(/\s*\((vertical|horizontal) layout\)/i, '')
  const title = isMaster ? first : first.replace(/^ROW\s*\w+\s*:?\s*/i, '')
  const summary = lines.slice(1, 3).join(' ').replace(/^[-*]\s*/, '').replace(/[*`_#>]/g, '').trim()
  const no = sid.replace('stage-', '').toUpperCase()
  const stats = STAGE_STATS[sid]

  if (isMaster) {
    const agents = workflowData.nodes.filter((n) => n._meta.category === 'agent' && !n.name.toLowerCase().startsWith('fallback')).length
    return (
      <div className="stg stg--master" style={{ width, height }}>
        <div className="stg__head" style={{ alignItems: 'center' }}>
          <div className="flex items-center gap-4 min-w-0">
            <Logo size={44} />
            <div className="min-w-0">
              <div className="stg__title" style={{ fontSize: 20 }}>
                {title}
              </div>
              <div className="stg__stats">
                <span>
                  <b>{workflowData.nodes.filter((n) => n._meta.category !== 'stickyNote').length}</b> nodes
                </span>
                <span>
                  <b>{BASE_EDGES.length}</b> wires
                </span>
                <span>
                  <b>{agents}</b> agents + fallbacks
                </span>
                <span>
                  <b>12</b> stages
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="stg" style={{ width, height, ['--st' as string]: `var(--st-${sid.replace('stage-', '')})` }} data-active={data.activeStage ? 'true' : undefined}>
      <div className="stg__head">
        <div className="flex items-start gap-4 min-w-0">
          <div className="stg__no" aria-hidden>
            {no}
          </div>
          <div className="min-w-0">
            <div className="stg__title" title={title}>
              {title}
            </div>
            {summary && <div className="stg__sum">{summary}</div>}
            {stats && (
              <div className="stg__stats">
                <span>
                  <b>{stats.nodes}</b> nodes
                </span>
                {stats.agents > 0 && (
                  <span>
                    <b>{stats.agents}</b> agent{stats.agents > 1 ? 's' : ''}
                  </span>
                )}
                <span>
                  <b>{stats.guarded}</b> guarded
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="stg__actions nodrag nopan">
          <button className="btn btn--sm" onClick={() => runStage(sid)} title="Play the workflow from this stage">
            <Play size={12} aria-hidden /> Play
          </button>
          <button className="btn btn--sm btn--icon" onClick={() => focusStage(sid)} aria-label="Zoom to this stage" title="Zoom to this stage">
            <Crosshair size={13} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
})
StickyGroupNode.displayName = 'StickyGroupNode'
