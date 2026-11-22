/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Cpu } from 'lucide-react'
import { NodeShell, type WfNodeData } from './NodeShell'

export const ModelNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => {
  const isFallback = data.raw.type.includes('OpenRouter')
  return (
    <NodeShell
      data={data}
      accentClass="acc-model"
      badge={isFallback ? 'Fallback model' : 'Main model'}
      icon={<Cpu size={14} />}
      subtitle={isFallback ? 'OpenRouter' : 'Google Gemini'}
    />
  )
})
ModelNode.displayName = 'ModelNode'
