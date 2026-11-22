/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Wrench } from 'lucide-react'
import { NodeShell, type WfNodeData } from './NodeShell'

export const ToolNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => (
  <NodeShell
    data={data}
    accentClass="acc-tool"
    badge="Agent tool"
    icon={<Wrench size={14} />}
    subtitle={data.raw._meta.stage.shortName}
  />
))
ToolNode.displayName = 'ToolNode'
