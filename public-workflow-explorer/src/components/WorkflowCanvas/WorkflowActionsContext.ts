/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import { createContext, useContext } from 'react'
import type { TraceMode } from '../../hooks/useWorkflowGraph'

export interface WorkflowActions {
  traceMode: TraceMode
  setTraceMode: (m: TraceMode) => void
  runFromNode: (id: string) => void
  runStage: (stageId: string) => void
  focusStage: (stageId: string) => void
}

export const WorkflowActionsContext = createContext<WorkflowActions>({
  traceMode: 'both',
  setTraceMode: () => {},
  runFromNode: () => {},
  runStage: () => {},
  focusStage: () => {},
})

export const useWorkflowActions = () => useContext(WorkflowActionsContext)
