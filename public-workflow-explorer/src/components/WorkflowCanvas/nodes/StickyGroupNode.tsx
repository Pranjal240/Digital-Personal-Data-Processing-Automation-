/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Layers, Cpu } from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'

interface StickyData {
  raw: WorkflowNode
  width?: number
  height?: number
  activeStage?: boolean
}

export const StickyGroupNode: React.FC<{ data: StickyData }> = memo(({ data }) => {
  const { raw } = data
  const params = raw.parameters || {}
  const width = data.width || params.width || 1800
  const height = data.height || params.height || 400
  const content: string = params.content || ''
  const isMaster = raw.name.includes('Master Overview')

  const lines = content.split('\n').filter((l) => l.trim().length)
  const title = (lines[0] || raw.name).replace(/^#+\s*/, '').replace(/\s*\((vertical|horizontal) layout\)/i, '')
  const summary = lines.slice(1, 3).join(' ').replace(/^[-*]\s*/, '').replace(/[*`_#>]/g, '').trim()

  return (
    <div
      style={{ width, height, padding: '18px 22px' }}
      className={`wf-stage ${isMaster ? 'wf-stage--master' : ''}`}
      data-active={data.activeStage ? 'true' : undefined}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          aria-hidden
          style={{
            display: 'inline-flex',
            padding: 8,
            borderRadius: 8,
            border: '1px solid var(--border-strong)',
            color: 'var(--trace-self)',
            background: 'var(--surface)',
          }}
        >
          {isMaster ? <Cpu size={18} /> : <Layers size={18} />}
        </span>
        <div className="min-w-0">
          <h3
            className="font-bold truncate"
            style={{ fontSize: 17, lineHeight: 1.25, color: 'var(--text)' }}
            title={title}
          >
            {title}
          </h3>
          {summary && (
            <p
              style={{
                marginTop: 3,
                fontSize: 12,
                lineHeight: 1.4,
                color: 'var(--text-2)',
                display: '-webkit-box',
                WebkitLineClamp: isMaster ? 3 : 1,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {summary}
            </p>
          )}
        </div>
      </div>
    </div>
  )
})
StickyGroupNode.displayName = 'StickyGroupNode'
