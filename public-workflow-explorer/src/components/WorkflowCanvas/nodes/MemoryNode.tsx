/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import { Brain } from 'lucide-react'
import { NodeShell, type WfNodeData } from './NodeShell'

export const MemoryNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => (
  <NodeShell
    data={data}
    accentClass="acc-memory"
    badge="Memory"
    icon={<Brain size={14} />}
    subtitle="Scoped to one job"
  />
))
MemoryNode.displayName = 'MemoryNode'
