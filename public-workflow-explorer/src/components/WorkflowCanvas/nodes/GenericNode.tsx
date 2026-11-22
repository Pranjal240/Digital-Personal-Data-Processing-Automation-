/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { memo } from 'react'
import {
  Webhook,
  Database,
  Globe,
  Code2,
  GitBranch,
  Split,
  Mail,
  UserCheck,
  OctagonAlert,
  Reply,
  Zap,
  Box,
} from 'lucide-react'
import type { NodeCategory } from '../../../types/workflow'
import { NodeShell, type WfNodeData } from './NodeShell'

const CONFIG: Partial<Record<NodeCategory, { badge: string; icon: React.ReactNode }>> = {
  trigger: { badge: 'Trigger', icon: <Webhook size={14} /> },
  database: { badge: 'PostgreSQL', icon: <Database size={14} /> },
  http: { badge: 'FastAPI call', icon: <Globe size={14} /> },
  code: { badge: 'Code', icon: <Code2 size={14} /> },
  condition: { badge: 'If', icon: <GitBranch size={14} /> },
  router: { badge: 'Switch', icon: <Split size={14} /> },
  notification: { badge: 'Gmail', icon: <Mail size={14} /> },
  humanGate: { badge: 'Human gate', icon: <UserCheck size={14} /> },
  webhookResponse: { badge: 'HTTP response', icon: <Reply size={14} /> },
  stop: { badge: 'Stop', icon: <OctagonAlert size={14} /> },
}

export const GenericNode: React.FC<{ data: WfNodeData }> = memo(({ data }) => {
  const { raw } = data
  const cat = raw._meta.category
  const cfg = CONFIG[cat] || { badge: 'Node', icon: <Box size={14} /> }
  const isError = raw.type.endsWith('errorTrigger')

  return (
    <NodeShell
      data={data}
      accentClass={`acc-${cat}`}
      badge={isError ? 'Error trigger' : cfg.badge}
      icon={isError ? <Zap size={14} /> : cfg.icon}
      subtitle={raw._meta.stage.shortName}
    />
  )
})
GenericNode.displayName = 'GenericNode'
