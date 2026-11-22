/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Playable scenarios. Each scenario is a list of node names. The engine resolves them to the
 * real nodes and the real wires of the exported workflow, so the animation can never drift from
 * the diagram.
 */

export type StepStatus = 'run' | 'fail' | 'recover' | 'wait' | 'end' | 'error-end'

export interface FlowStep {
  nodeId: string
  /** Nodes that start at the same moment (parallel fan-out). */
  parallelIds: string[]
  /** Wires travelled to reach this step. */
  edgeIds: string[]
  status: StepStatus
  /** Attached model / memory / tool nodes used by this step. */
  supportIds: string[]
  /** True when no wire exists (n8n hands over to the Error Workflow). */
  hop: boolean
  /** Which time this node has run in the scenario (1, 2, ...). */
  visit: number
  note?: string
}

export interface ScenarioMeta {
  id: string
  title: string
  tagline: string
  tone: 'ok' | 'warn' | 'error'
  /** Start the LLM outage switch on for this scenario. */
  outage?: boolean
}

export interface GraphIndex {
  nameToId: Map<string, string>
  idToName: Map<string, string>
  edges: {
    id: string
    source: string
    target: string
    sourceHandle?: string | null
    connectionType: string
    routeIndex: number
  }[]
  categoryOf: (id: string) => string
  stageOf: (id: string) => string
}

type Item =
  | string
  | {
      n: string
      /** Source handle used by the wire into this step (true, false, fallback, route-2 ...). */
      h?: string
      /** Take the wire from this node instead of the previous step. */
      from?: string
      /** Nodes that start in parallel with this one. */
      par?: string[]
      note?: string
      status?: StepStatus
      /** No wire. */
      hop?: boolean
    }

// ---------------------------------------------------------------------------------------------
// Path segments
// ---------------------------------------------------------------------------------------------
const INTAKE: Item[] = [
  'Webhook: Document Upload',
  'Validate Input & Config',
  'IF: Input Valid?',
  { n: 'Respond: 202 Accepted', h: 'true', par: ['Postgres: Init Job State'], note: 'Valid upload. The caller gets 202 immediately while the job state is created in parallel.' },
  { n: 'Restore Binary for Extraction', from: 'Postgres: Init Job State' },
  'FastAPI: Extract Text & Evidence',
  'Validate Extraction & Build Evidence Store',
]

const AGENT0: Item[] = [
  { n: 'Agent 0: Orchestrator', par: ['Postgres: Log Extraction & Evidence'], note: 'Evidence is logged to PostgreSQL while Agent 0 builds the execution plan.' },
  { n: 'Parse & Validate A0' },
]

const agentRun = (n: number, titleParse = true): Item[] => {
  const name = AGENT_NAMES[n]
  return titleParse ? [name, `Parse & Validate A${n}`] : [name]
}

const AGENT_NAMES: Record<number, string> = {
  0: 'Agent 0: Orchestrator',
  1: 'Agent 1: Document Intelligence',
  2: 'Agent 2: Personal Data ID',
  3: 'Agent 3: Processing Activities',
  4: 'Agent 4: Data Flow Analysis',
  5: 'Agent 5: DPDP Compliance Mapping',
  6: 'Agent 6: Risk & Gap Assessment',
  7: 'Agent 7: QA & Evidence Review',
  8: 'Agent 8: Pre-Approval Briefing',
}

const QA_TAIL_PASS: Item[] = [
  'Agent 7: QA & Evidence Review',
  'Postgres: Read Job State (QA)',
  'Parse & Validate A7 (QA Gate)',
  'IF: QA Needs Retry (<2)?',
  { n: 'Generate Mermaid (Level 0 & Level 1)', h: 'false', note: 'QA passed, so the deterministic diagram step runs.' },
]

const HUMAN_GATE: Item[] = [
  'Agent 8: Pre-Approval Briefing',
  'Build Pre-Approval Review Doc & SQL Attachment',
  'Gmail: Send Approval Questionnaire',
  'Wait: Human Approval Form',
]

const APPROVED_TAIL: Item[] = [
  { n: 'IF: Approved (Yes)?', par: ['Postgres: Record Approval Audit'], note: 'The decision is audited in parallel with the routing.' },
  { n: 'Build Approved Consolidated Package', h: 'true' },
  'FastAPI: Persist & Generate All Reports',
  'Postgres: Audit Job Completed',
  'Prepare Final Confirmation Attachments',
  { n: 'Gmail: Send Final Confirmation & Reports', status: 'end' },
]

const ERROR_HANDLER: Item[] = [
  { n: 'Error Trigger', hop: true, note: 'n8n starts the Error Workflow. There is no wire on the canvas for this hand-over.' },
  'Format & Sanitize Error',
  { n: 'FastAPI: Report Job Error', par: ['Postgres: Audit Workflow Error'], status: 'error-end', note: 'The backend and the audit table are both told, in parallel.' },
]

export const SCENARIOS: ScenarioMeta[] = [
  { id: 'happy', title: 'Happy path', tagline: 'Upload to final email, approved first time.', tone: 'ok' },
  { id: 'invalid', title: 'Bad upload', tagline: 'Invalid request is refused with HTTP 400.', tone: 'error' },
  { id: 'outage', title: 'LLM outage', tagline: 'Gemini fails, OpenRouter fallback takes over.', tone: 'warn', outage: true },
  { id: 'extract', title: 'Extraction fails', tagline: 'FastAPI is down, Error Workflow reports it.', tone: 'error' },
  { id: 'qa', title: 'QA self-correction', tagline: 'Agent 7 sends work back to Agent 5, then passes.', tone: 'warn' },
  { id: 'revision', title: 'Human asks changes', tagline: 'Reviewer requests changes, Agent 4 onward re-run.', tone: 'warn' },
  { id: 'reject', title: 'Human rejects', tagline: 'Reviewer rejects, job closes as rejected.', tone: 'error' },
  { id: 'limit', title: 'Revision limit', tagline: 'Too many revisions, run stops with an error.', tone: 'error' },
]

function scenarioItems(id: string): Item[] {
  switch (id) {
    case 'happy':
      return [
        ...INTAKE,
        ...AGENT0,
        ...agentRun(1),
        ...agentRun(2),
        ...agentRun(3),
        ...agentRun(4),
        ...agentRun(5),
        ...agentRun(6),
        ...QA_TAIL_PASS,
        ...HUMAN_GATE,
        ...APPROVED_TAIL,
      ]
    case 'invalid':
      return [
        'Webhook: Document Upload',
        'Validate Input & Config',
        'IF: Input Valid?',
        { n: 'Respond: 400 Rejected', h: 'false', status: 'error-end', note: 'Rejected at the door. No job row, no extraction, no LLM cost.' },
      ]
    case 'outage':
      return [...INTAKE.slice(-1), ...AGENT0, ...agentRun(1), ...agentRun(2), ...agentRun(3)]
    case 'extract':
      return [
        ...INTAKE.slice(0, 5),
        { n: 'FastAPI: Extract Text & Evidence', status: 'fail', note: 'The backend times out. The node retries, then the execution fails.' },
        ...ERROR_HANDLER,
      ]
    case 'qa':
      return [
        ...agentRun(6),
        'Agent 7: QA & Evidence Review',
        'Postgres: Read Job State (QA)',
        'Parse & Validate A7 (QA Gate)',
        { n: 'IF: QA Needs Retry (<2)?', note: 'QA found unsupported claims in the DPDP mapping and asks for a retry.' },
        { n: 'Postgres: Increment QA Attempts', h: 'true' },
        'Prepare QA Self-Correction',
        'Switch: Route QA Revision',
        { n: AGENT_NAMES[5], h: 'route-2', note: 'The router sends the work back to the earliest agent that must change: Agent 5.' },
        'Parse & Validate A5',
        ...agentRun(6),
        ...QA_TAIL_PASS,
      ]
    case 'revision':
      return [
        'Build Pre-Approval Review Doc & SQL Attachment',
        'Gmail: Send Approval Questionnaire',
        'Wait: Human Approval Form',
        { n: 'IF: Approved (Yes)?', par: ['Postgres: Record Approval Audit'], note: 'The reviewer answered "No - Request Changes".' },
        { n: 'IF: Rejected (Terminal)?', h: 'false' },
        { n: 'Postgres: Increment Human Attempts', h: 'false' },
        'IF: Human Attempts <= 2?',
        { n: 'Switch: Route Human Revision', h: 'true' },
        { n: AGENT_NAMES[4], h: 'route-1', note: 'The reviewer comments point at the data flow, so Agent 4 restarts.' },
        'Parse & Validate A4',
        ...agentRun(5),
        ...agentRun(6),
        ...QA_TAIL_PASS,
        ...HUMAN_GATE,
        ...APPROVED_TAIL,
      ]
    case 'reject':
      return [
        'Gmail: Send Approval Questionnaire',
        'Wait: Human Approval Form',
        { n: 'IF: Approved (Yes)?', par: ['Postgres: Record Approval Audit'], note: 'The reviewer answered "No - Reject".' },
        { n: 'IF: Rejected (Terminal)?', h: 'false' },
        { n: 'Postgres: Mark Job Rejected', h: 'true', status: 'end', note: 'A clean terminal state. Reports are never generated for a rejected job.' },
      ]
    case 'limit':
      return [
        'Gmail: Send Approval Questionnaire',
        'Wait: Human Approval Form',
        { n: 'IF: Approved (Yes)?', par: ['Postgres: Record Approval Audit'] },
        { n: 'IF: Rejected (Terminal)?', h: 'false' },
        { n: 'Postgres: Increment Human Attempts', h: 'false' },
        'IF: Human Attempts <= 2?',
        { n: 'Stop and Error: Max Human Revisions', h: 'false', status: 'fail', note: 'The third request for changes exceeds the limit. The run stops on purpose.' },
        ...ERROR_HANDLER,
      ]
    default:
      return []
  }
}

// ---------------------------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------------------------
export interface BuildOptions {
  outage: boolean
}

export interface BuildResult {
  steps: FlowStep[]
  warnings: string[]
}

export function buildScenario(id: string, index: GraphIndex, opts: BuildOptions): BuildResult {
  const warnings: string[] = []
  const items = scenarioItems(id)
  const steps: FlowStep[] = []
  const visits = new Map<string, number>()

  // fallback lookup (agent id -> fallback id) from route 1 wires
  const fallbackOf = new Map<string, string>()
  index.edges.forEach((e) => {
    if (e.connectionType === 'main' && e.routeIndex === 1 && index.categoryOf(e.source) === 'agent' && index.categoryOf(e.target) === 'agent') {
      fallbackOf.set(e.source, e.target)
    }
  })

  // supports (attached model / memory / tool) per agent, same stage only
  const supports = new Map<string, string[]>()
  index.edges.forEach((e) => {
    if (!e.connectionType.startsWith('ai_')) return
    if (index.stageOf(e.source) !== index.stageOf(e.target)) return
    supports.set(e.target, [...(supports.get(e.target) || []), e.source])
  })

  const findEdge = (src: string, tgt: string, handle?: string) => {
    const candidates = index.edges.filter((e) => e.source === src && e.target === tgt && e.connectionType === 'main')
    if (handle) {
      const exact = candidates.find((e) => e.sourceHandle === handle)
      if (exact) return exact
    }
    return candidates[0]
  }

  let prevId: string | null = null // node the next wire starts from

  const push = (nodeId: string, edgeIds: string[], status: StepStatus, parallelIds: string[], hop: boolean, note?: string) => {
    const visit = (visits.get(nodeId) || 0) + 1
    visits.set(nodeId, visit)
    steps.push({
      nodeId,
      parallelIds,
      edgeIds,
      status,
      supportIds: supports.get(nodeId) || [],
      hop,
      visit,
      note,
    })
  }

  items.forEach((raw) => {
    const it = typeof raw === 'string' ? { n: raw } : raw
    const id = index.nameToId.get(it.n)
    if (!id) {
      warnings.push(`Unknown node: ${it.n}`)
      return
    }
    const parIds = (it.par || []).map((p) => {
      const pid = index.nameToId.get(p)
      if (!pid) warnings.push(`Unknown parallel node: ${p}`)
      return pid
    }).filter(Boolean) as string[]

    const fromId = it.from ? index.nameToId.get(it.from) || null : prevId

    const isPrimaryAgent = index.categoryOf(id) === 'agent' && !index.idToName.get(id)!.toLowerCase().startsWith('fallback')
    const fb = fallbackOf.get(id)

    const wires = (target: string, handle?: string): { edgeIds: string[]; hop: boolean } => {
      if (!fromId || it.hop) return { edgeIds: [], hop: !!it.hop }
      const e = findEdge(fromId, target, handle)
      if (!e) {
        warnings.push(`No wire ${index.idToName.get(fromId)} -> ${index.idToName.get(target)}`)
        return { edgeIds: [], hop: true }
      }
      return { edgeIds: [e.id], hop: false }
    }

    const mainWire = wires(id, it.h)
    const parWires = parIds.flatMap((p) => {
      const e = fromId ? findEdge(fromId, p, it.h) : undefined
      if (fromId && !e) warnings.push(`No wire ${index.idToName.get(fromId)} -> ${index.idToName.get(p)}`)
      return e ? [e.id] : []
    })

    if (opts.outage && isPrimaryAgent && fb) {
      // primary agent fails, the fallback agent picks the work up
      push(id, [...mainWire.edgeIds, ...parWires], 'fail', parIds, mainWire.hop, 'The primary model is down. The agent error output fires.')
      const fe = findEdge(id, fb, 'fallback')
      if (!fe) warnings.push(`No fallback wire for ${index.idToName.get(id)}`)
      push(fb, fe ? [fe.id] : [], 'recover', [], !fe, 'The fallback agent repeats the call on an OpenRouter model with the same prompt, memory and tools.')
      prevId = fb
      return
    }

    push(id, [...mainWire.edgeIds, ...parWires], it.status || (it.n.startsWith('Wait:') ? 'wait' : 'run'), parIds, mainWire.hop, it.note)
    prevId = id
  })

  return { steps, warnings }
}
