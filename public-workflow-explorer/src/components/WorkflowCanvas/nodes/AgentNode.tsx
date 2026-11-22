/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Bot, LifeBuoy } from 'lucide-react'
import { NodeShell, type WfNodeData } from './NodeShell'

export const AgentNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => {
  const { raw } = data
  const isFallback = raw.name.toLowerCase().startsWith('fallback')
  const agentId = raw._meta.agentId || 'A?'
  const idx = agentId.replace(/\D/g, '') || '0'
  const title = raw.name.replace(/^FallBack(\d)/i, 'Fallback Agent $1')

  return (
    <NodeShell
      data={{ ...data, raw: { ...raw, name: title } }}
      accentClass={`acc-a${idx}`}
      badge={isFallback ? `Fallback ${agentId}` : `Agent ${agentId}`}
      icon={isFallback ? <LifeBuoy size={14} /> : <Bot size={14} />}
      subtitle={isFallback ? 'OpenRouter model, runs on error' : raw._meta.stage.shortName}
    />
  )
})
AgentNode.displayName = 'AgentNode'
