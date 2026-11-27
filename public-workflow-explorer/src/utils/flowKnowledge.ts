/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Plain-language knowledge for every kind of step: what it does, how it can fail,
 * how the workflow absorbs the failure and how to build the same thing in n8n.
 */

import type { WorkflowNode, AgentInfo } from '../types/workflow'

export interface FailureMode {
  problem: string
  handling: string
  implement: string
}

export interface StepKnowledge {
  what: string
  failures: FailureMode[]
  /** Facts read straight from the exported node (retries, error output, timeout, credentials). */
  config: string[]
}

interface Rule {
  test: (name: string, n: WorkflowNode) => boolean
  what: string
  failures: FailureMode[]
}

const RULES: Rule[] = [
  {
    test: (name) => name.startsWith('Webhook:'),
    what: 'Receives the uploaded document over a header-authenticated webhook and starts a new job.',
    failures: [
      {
        problem: 'Missing or wrong auth header, oversized file, unsupported file type.',
        handling: 'Nothing expensive runs yet. The next Code node validates the request and the IF node turns bad requests into an HTTP 400.',
        implement: 'Webhook node: Authentication = Header Auth, Respond = Using Respond to Webhook node. Check size and MIME in the Code node that follows.',
      },
      {
        problem: 'The caller retries the upload and a duplicate job would be created.',
        handling: 'The job_id is the primary key in PostgreSQL and the init query is an upsert, so a retry updates the same job.',
        implement: 'INSERT ... ON CONFLICT (job_id) DO UPDATE in the Postgres node.',
      },
    ],
  },
  {
    test: (name) => name === 'Validate Input & Config',
    what: 'Reads the request body, checks tenant, project and file, and resolves model and backend settings from environment variables.',
    failures: [
      {
        problem: 'Required field missing, or an environment variable is not set.',
        handling: 'Tenant, project and client name fall back to defaults. A bad ID, a missing or unsupported file, an oversized file or missing consent marks the request invalid so the IF node rejects it.',
        implement: 'Code node: wrap $env reads in try/catch, return { valid:false, reason } instead of throwing.',
      },
    ],
  },
  {
    test: (name) => name === 'IF: Input Valid?',
    what: 'Splits the run: valid requests continue, invalid ones are answered immediately.',
    failures: [
      {
        problem: 'Invalid payload.',
        handling: 'The false output goes to Respond: 400 Rejected. The true output fans out in parallel: Respond 202 to the caller and Init Job State in the database.',
        implement: 'IF node with a strict boolean condition on valid; wire output 0 to two nodes and output 1 to the 400 response.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Respond:'),
    what: 'Answers the HTTP caller straight away so the upload never waits for the long AI pipeline.',
    failures: [
      {
        problem: 'Caller waits too long and times out.',
        handling: 'The 202 is sent before extraction starts. Progress is tracked in the job_state table, not in the HTTP connection.',
        implement: 'Respond to Webhook node with response code 202 / 400 and a small JSON body containing job_id.',
      },
    ],
  },
  {
    test: (name) => name === 'Postgres: Init Job State',
    what: 'Creates the tenant, project and job rows and sets the job to running with qa_attempts and human_attempts at 0.',
    failures: [
      {
        problem: 'Database temporarily unavailable, or the job already exists.',
        handling: 'The query is idempotent. A database failure stops the run and reaches the Error Trigger.',
        implement: 'Postgres node: Execute Query with $1..$4 query replacement (never string concatenation). Settings: Retry On Fail.',
      },
    ],
  },
  {
    test: (name) => name === 'Restore Binary for Extraction',
    what: 'Re-attaches the original file to the item after the database step, because the file must reach the extractor intact.',
    failures: [
      {
        problem: 'Binary data is lost between nodes.',
        handling: 'The Code node takes the file back from the Validate Input node instead of relying on the item that passed through Postgres.',
        implement: 'Code node: const v = $("Validate Input & Config").last(); return [{ json: v.json, binary: v.binary }].',
      },
    ],
  },
  {
    test: (name) => name.startsWith('FastAPI: Extract'),
    what: 'Sends the file to the FastAPI backend, which extracts text, tables and evidence chunks (PyMuPDF, python-docx, openpyxl) and optionally redacts PII.',
    failures: [
      {
        problem: 'Backend timeout, 5xx, corrupt or password-protected file.',
        handling: 'The request is retried. If every try fails, the execution fails and the global Error Trigger workflow records the error against the job.',
        implement: 'HTTP Request node: multipart-form-data, Header Auth credential, Options > Timeout 180000, Settings > Retry On Fail.',
      },
      {
        problem: 'Scanned pages with little or no text.',
        handling: 'The backend returns extraction warnings, which are stored with the evidence and visible to Agent 0.',
        implement: 'Return a warnings array from the API and persist it in the evidence log.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Validate Extraction'),
    what: 'Checks the extraction result, builds the evidence store (chunks with evidence_id) and the preview text the agents read.',
    failures: [
      {
        problem: 'Extraction returned no text or no chunks.',
        handling: 'The step throws before any LLM call, so no agent can invent content for an empty document. The error workflow takes over.',
        implement: 'Code node: if (!chunks.length) throw new Error("Extraction produced no evidence").',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Postgres: Log Extraction'),
    what: 'Stores extraction metadata and every evidence chunk with its hash, so later citations can be verified.',
    failures: [
      {
        problem: 'Write fails.',
        handling: 'Runs in parallel with Agent 0. A failure ends in the error workflow and the job is marked failed, not silently half-saved.',
        implement: 'Postgres node with query replacement and Retry On Fail.',
      },
    ],
  },
  {
    test: (name) => /^Parse & Validate A\d \(QA Gate\)$/.test(name),
    what: 'Validates the QA agent output and decides whether the package can go forward or needs targeted self-correction.',
    failures: [
      {
        problem: 'QA output is not valid JSON or lacks a verdict.',
        handling: 'The step throws a descriptive error, and the error workflow records it.',
        implement: 'Code node: strip <think> blocks and code fences, JSON.parse the first { to last }, then check required keys.',
      },
      {
        problem: 'QA finds unsupported claims.',
        handling: 'Sets trigger_qa_retry and earliest_target so the router can send the work back to the right agent.',
        implement: 'Return { trigger_qa_retry, earliest_target: "A3".."A6" } from the Code node.',
      },
    ],
  },
  {
    test: (name) => /^Parse & Validate A\d$/.test(name),
    what: 'Cleans the agent text, parses it as JSON, checks the schema and verifies every cited evidence_id exists in the evidence store.',
    failures: [
      {
        problem: 'Model returns prose, code fences, <think> text, broken JSON or a made-up evidence_id.',
        handling: 'Fences and <think> blocks are stripped. Broken JSON or a wrong shape stops the run. Evidence ids that do not exist are removed before the next step.',
        implement: 'Code node: keep only ids found in new Set(chunks.map(c => c.evidence_id)); throw if required arrays are absent.',
      },
    ],
  },
  {
    test: (name) => name === 'Postgres: Read Job State (QA)',
    what: 'Reads the current qa_attempts value so the retry limit is enforced from the database, not from memory.',
    failures: [
      {
        problem: 'Attempt counter is stale after a restart.',
        handling: 'The counter lives in PostgreSQL, so a restarted execution still sees the true number of attempts.',
        implement: 'SELECT qa_attempts FROM job_state WHERE job_id = $1.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('IF: QA Needs Retry'),
    what: 'Decides between a targeted self-correction loop and moving on to diagram generation. The retry limit is two attempts.',
    failures: [
      {
        problem: 'QA keeps failing and the loop never ends.',
        handling: 'trigger_qa_retry is only true while attempts are below the limit; after that the package continues with the QA findings attached for the human reviewer.',
        implement: 'Boolean IF on trigger_qa_retry, computed in the QA Gate code as attempts < 2.',
      },
    ],
  },
  {
    test: (name) => name === 'Postgres: Increment QA Attempts',
    what: 'Adds one to qa_attempts before another correction round.',
    failures: [
      {
        problem: 'Two writers update the counter at once.',
        handling: 'The increment is done in SQL, not read-modify-write in a Code node.',
        implement: 'UPDATE job_state SET qa_attempts = qa_attempts + 1 WHERE job_id = $1 RETURNING qa_attempts.',
      },
    ],
  },
  {
    test: (name) => name === 'Prepare QA Self-Correction',
    what: 'Turns the QA findings into feedback for the earliest agent that needs to change its work.',
    failures: [
      {
        problem: 'Feedback is vague so the agent repeats its mistake.',
        handling: 'Findings are attached per agent and the earliest affected agent is chosen, so later agents re-run on corrected input.',
        implement: 'Code node: group findings by agent, compute earliest_target, pass them as a feedback block in the next prompt.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Switch: Route'),
    what: 'Sends the correction back to Agent 3, 4, 5 or 6, whichever is the earliest one that must redo its work.',
    failures: [
      {
        problem: 'No route matches.',
        handling: 'Each output has an explicit equals rule on earliest_target (A3 to A6), so only the intended agent restarts.',
        implement: 'Switch node v3: rules on earliest_target, rename outputs Route_A3 to Route_A6.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Generate Mermaid'),
    what: 'Builds the data-flow diagrams (Level 0 and Level 1) with plain code, not with a model.',
    failures: [
      {
        problem: 'Invalid diagram syntax.',
        handling: 'Because it is deterministic code, the same input always gives the same diagram, and there is no model that can invent shapes.',
        implement: 'Code node that maps validated Agent 4 data-flow entities to Mermaid text.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Build Pre-Approval'),
    what: 'Assembles the review document and the SQL attachment the human reviewer receives.',
    failures: [
      {
        problem: 'Review package missing a section.',
        handling: 'The document is built from validated agent outputs only, so a missing section throws before the email is sent.',
        implement: 'Code node that renders HTML and returns it as a binary attachment.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Gmail: Send Approval'),
    what: 'Emails the reviewer the briefing, the review document and a link to the approval form.',
    failures: [
      {
        problem: 'Gmail quota, expired OAuth token or a bounced address.',
        handling: 'A failed send stops the run and reaches the Error Trigger, so the job is not left waiting for a reviewer who was never notified.',
        implement: 'Gmail node with OAuth2 credential, Retry On Fail, and an error branch that logs delivery failure.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Wait: Human'),
    what: 'Pauses the whole execution until the reviewer submits the Yes / No form. Nothing polls and no compute is used while waiting.',
    failures: [
      {
        problem: 'The reviewer never answers.',
        handling: 'The execution simply stays parked, safely stored by n8n. A resume timeout or reminder email can be added without changing the rest of the flow.',
        implement: 'Wait node: Resume = On Form Submitted, dropdown Yes / No - Request Changes / No - Reject, optional Limit Wait Time.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Postgres: Record Approval'),
    what: 'Writes the reviewer decision to the audit table, in parallel with the decision routing.',
    failures: [
      {
        problem: 'Audit write fails.',
        handling: 'This node is set to continue on error, so the run carries on even if the audit write fails. Change that setting if you need a guaranteed audit trail.',
        implement: 'Postgres insert into audit table with query replacement.',
      },
    ],
  },
  {
    test: (name) => name === 'IF: Approved (Yes)?',
    what: 'If the reviewer approved, the run continues to reporting. Otherwise it moves to the rejection check.',
    failures: [
      {
        problem: 'Ambiguous answer.',
        handling: 'The form is a fixed dropdown with three options, so there is no free text to misread.',
        implement: 'IF on the dropdown value equals "Yes".',
      },
    ],
  },
  {
    test: (name) => name === 'IF: Rejected (Terminal)?',
    what: 'Separates a permanent rejection from a request for changes.',
    failures: [
      {
        problem: 'Reviewer rejects the package.',
        handling: 'Rejection ends the job: the status is stored and no revision loop starts.',
        implement: 'IF on the dropdown value equals "No - Reject".',
      },
    ],
  },
  {
    test: (name) => name === 'Postgres: Mark Job Rejected',
    what: 'Marks the job rejected in the database. This is a clean terminal state, not an error.',
    failures: [
      {
        problem: 'Status write fails.',
        handling: 'The error workflow reports it. Rejected jobs never trigger report generation.',
        implement: "UPDATE job_state SET status = 'rejected' WHERE job_id = $1.",
      },
    ],
  },
  {
    test: (name) => name === 'Postgres: Increment Human Attempts',
    what: 'Counts how many times the reviewer has asked for changes.',
    failures: [
      {
        problem: 'The counter is lost on restart.',
        handling: 'It is stored in PostgreSQL, so the limit is enforced across restarts.',
        implement: 'UPDATE job_state SET human_attempts = human_attempts + 1 RETURNING human_attempts.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('IF: Human Attempts'),
    what: 'Allows at most two revision rounds before the job stops.',
    failures: [
      {
        problem: 'Endless revision requests.',
        handling: 'After the limit the false output goes to Stop and Error, which fails the run on purpose and triggers the error workflow.',
        implement: 'IF number human_attempts lte 2.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Stop and Error'),
    what: 'Ends the run on purpose when the revision limit is exceeded and raises an error for the global handler.',
    failures: [
      {
        problem: 'Revision limit reached.',
        handling: 'The run stops with a clear message and the Error Trigger workflow logs and reports it against the job.',
        implement: 'Stop and Error node with a fixed error message.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Build Approved Consolidated'),
    what: 'Merges all validated agent outputs and the approval into the final package.',
    failures: [
      {
        problem: 'An upstream result is missing.',
        handling: 'Only approved, validated data is merged; a missing piece throws instead of producing a partial report.',
        implement: 'Code node reading $("Parse & Validate A#").last().json.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('FastAPI: Persist'),
    what: 'Asks the backend to store the results and generate the JSON, CSV, Excel, PDF and Word reports.',
    failures: [
      {
        problem: 'Report generation fails or times out.',
        handling: 'The call is retried. Approval is already recorded, so re-running report generation is safe.',
        implement: 'HTTP Request node with Header Auth, timeout and Retry On Fail; make the endpoint idempotent per job_id.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Postgres: Audit Job Completed'),
    what: 'Records that the job finished and the reports exist.',
    failures: [
      {
        problem: 'Audit write fails after reports exist.',
        handling: 'The error workflow flags it so the job is not silently missing its completion record.',
        implement: 'Postgres insert/update with query replacement.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Prepare Final Confirmation'),
    what: 'Collects the generated reports as attachments for the final email.',
    failures: [
      {
        problem: 'Attachment missing.',
        handling: 'If the backend returns no Word report, the earlier review document is attached instead.',
        implement: 'Code node that maps report URLs / binaries to attachments.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Gmail: Send Final'),
    what: 'Emails the approved package and all reports to the client. This is the last step of a successful run.',
    failures: [
      {
        problem: 'Delivery fails after approval.',
        handling: 'The node continues on error, so a failed email does not raise an alarm. The reports are already stored; check the execution log and resend.',
        implement: 'Gmail node with OAuth2 and Retry On Fail.',
      },
    ],
  },
  {
    test: (name) => name === 'Error Trigger',
    what: 'Starts whenever any node in the main workflow fails. This is the single safety net for the whole pipeline.',
    failures: [
      {
        problem: 'Any uncaught failure in the main workflow.',
        handling: 'Every failure lands here exactly once with the failing node, message and execution id.',
        implement: 'Put an Error Trigger node in the workflow. n8n then uses the workflow as its own error handler for activated runs.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Format & Sanitize'),
    what: 'Shapes the error into a clean record and removes sensitive content before it is stored or sent anywhere.',
    failures: [
      {
        problem: 'Error text contains personal data or secrets.',
        handling: 'The message is cut to 350 characters and OpenRouter keys are removed. Other sensitive text could remain, so protect the audit tables.',
        implement: 'Code node: truncate, redact keys (add emails and tokens if you need that), keep job_id, node name and execution id.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('FastAPI: Report Job Error'),
    what: 'Tells the backend the job failed so the job status and any client-facing state are updated.',
    failures: [
      {
        problem: 'Backend unreachable while reporting an error.',
        handling: 'The error is also written to PostgreSQL in parallel, so the failure is still recorded.',
        implement: 'HTTP Request with a short timeout; a parallel Postgres audit node.',
      },
    ],
  },
  {
    test: (name) => name.startsWith('Postgres: Audit Workflow Error'),
    what: 'Stores the sanitized error in the audit table.',
    failures: [
      {
        problem: 'Database is the thing that failed.',
        handling: 'The backend report runs in parallel, so at least one record of the failure exists.',
        implement: 'Postgres insert with query replacement.',
      },
    ],
  },
]

const AGENT_FAILURES: FailureMode[] = [
  {
    problem: 'Primary model outage, rate limit or timeout.',
    handling: 'The agent has an error output. It sends the same input to the fallback agent, which uses an OpenRouter model with the same prompt, memory and tools.',
    implement: 'Agent node: Settings > On Error = Continue (using error output). Wire output 2 to the FallBack agent, same system message, OpenRouter chat model.',
  },
  {
    problem: 'Answer is not valid JSON, or cites evidence that does not exist.',
    handling: 'The Parse & Validate node after it strips fences, parses JSON and removes evidence ids that do not exist. Broken output stops there.',
    implement: 'Code node with schema checks and a Set of valid evidence ids.',
  },
  {
    problem: 'A tool returns nothing useful.',
    handling: 'Prompt rules forbid inventing facts. Weak support is caught later by Agent 7 (QA & Evidence Review).',
    implement: 'Tool Code node returns an explicit empty result, and the system message says what to do with it.',
  },
]

const FALLBACK_AGENT_FAILURES: FailureMode[] = [
  {
    problem: 'The fallback model also fails.',
    handling: 'There is no third tier. The execution fails and the global Error Trigger workflow records it, so the job is reported instead of hanging.',
    implement: 'Leave the fallback agent without an error output so failures bubble to the Error Workflow.',
  },
  AGENT_FAILURES[1],
]

const CATEGORY_DEFAULT: Record<string, Omit<StepKnowledge, 'config'>> = {
  model: {
    what: 'The language model this agent calls. Main agents use Gemini; fallback agents use OpenRouter.',
    failures: [
      {
        problem: 'Rate limit, timeout, safety block or provider outage.',
        handling: 'The agent error output switches to the fallback agent, which uses a different provider.',
        implement: 'Two chat model nodes from different providers, one per agent.',
      },
    ],
  },
  memory: {
    what: 'PostgreSQL chat memory keyed by session, so an agent keeps context for its own job only.',
    failures: [
      {
        problem: 'Context from one job leaks into another.',
        handling: 'The session key is scoped per job, so each run has its own memory.',
        implement: 'Postgres Chat Memory node with a session key expression that contains job_id.',
      },
    ],
  },
  tool: {
    what: 'A small code tool the agent can call during its answer, for example to search or retrieve evidence.',
    failures: [
      {
        problem: 'Empty or slow result.',
        handling: 'The tool returns an explicit empty result and the agent is instructed not to fill gaps with guesses.',
        implement: 'Tool Code node with a clear description and a bounded result size.',
      },
    ],
  },
  code: {
    what: 'A JavaScript step that transforms data between nodes.',
    failures: [
      {
        problem: 'Unexpected input shape.',
        handling: 'The code checks its inputs and throws a clear message, which the Error Trigger workflow records.',
        implement: 'Validate input at the top of the Code node and fail fast.',
      },
    ],
  },
  database: {
    what: 'A PostgreSQL step that stores job state or audit data.',
    failures: [
      {
        problem: 'Connection error or constraint violation.',
        handling: 'Queries use parameters. A failure stops the run and reaches the Error Trigger, unless the node is set to continue.',
        implement: 'Postgres node: query replacement, Retry On Fail.',
      },
    ],
  },
  http: {
    what: 'A call to the FastAPI backend.',
    failures: [
      {
        problem: 'Timeout or server error.',
        handling: 'Calls that have retry switched on try again; after that the Error Trigger takes over.',
        implement: 'HTTP Request with Header Auth, timeout and Retry On Fail.',
      },
    ],
  },
  condition: {
    what: 'Splits the flow into a true and a false branch.',
    failures: [{ problem: 'Wrong branch taken.', handling: 'Conditions use strict types on values produced by validated code.', implement: 'IF node v2 with strict type validation.' }],
  },
  router: {
    what: 'Routes the item to one of several next steps.',
    failures: [{ problem: 'No matching route.', handling: 'Every output has an explicit rule.', implement: 'Switch node with one rule per output.' }],
  },
  notification: {
    what: 'Sends an email.',
    failures: [{ problem: 'Send fails.', handling: 'Retry, then the error workflow.', implement: 'Gmail node with OAuth2 and Retry On Fail.' }],
  },
  humanGate: {
    what: 'Waits for a person.',
    failures: [{ problem: 'No answer.', handling: 'The execution stays parked until the form is submitted.', implement: 'Wait node, resume on form.' }],
  },
  webhookResponse: {
    what: 'Answers the HTTP caller.',
    failures: [{ problem: 'Caller times out.', handling: 'Answered immediately with 202.', implement: 'Respond to Webhook.' }],
  },
  stop: {
    what: 'Ends the run with an error on purpose.',
    failures: [{ problem: 'Limit reached.', handling: 'Stops and raises an error for the error workflow.', implement: 'Stop and Error node.' }],
  },
  trigger: {
    what: 'Starts a workflow.',
    failures: [{ problem: 'Trigger payload invalid.', handling: 'Validated by the next node.', implement: 'Validate at the first Code node.' }],
  },
}

function configFacts(n: WorkflowNode): string[] {
  const facts: string[] = []
  const anyN = n as any
  if (anyN.retryOnFail) {
    facts.push(`Retry on fail: ${anyN.maxTries ?? 3} tries${anyN.waitBetweenTries ? `, ${anyN.waitBetweenTries} ms apart` : ''}`)
  }
  if (anyN.onError === 'continueErrorOutput') facts.push('On error: continue using the error output (second wire)')
  else if (anyN.onError === 'continueRegularOutput') facts.push('On error: continue with the regular output')
  if (anyN.executeOnce) facts.push('Executes once per run, not once per item')
  const timeout = n.parameters?.options?.timeout
  if (timeout) facts.push(`HTTP timeout: ${Math.round(Number(timeout) / 1000)} s`)
  if (n.parameters?.method && n.type.endsWith('httpRequest')) facts.push(`${String(n.parameters.method).toUpperCase()} request to the backend`)
  if (n.credentials) {
    const kinds = Object.keys(n.credentials)
    if (kinds.length) facts.push(`Credential type: ${kinds.join(', ')} (secret value removed in this export)`)
  }
  return facts
}

export function knowledgeFor(node: WorkflowNode, agent?: AgentInfo | null): StepKnowledge {
  const cat = node._meta.category
  const config = configFacts(node)

  if (cat === 'agent') {
    const isFallback = node.name.toLowerCase().startsWith('fallback')
    const what = agent
      ? isFallback
        ? `Backup for ${agent.name}. Runs only when the primary agent errors. ${agent.responsibility}`
        : agent.responsibility
      : 'An AI agent step.'
    return { what, failures: isFallback ? FALLBACK_AGENT_FAILURES : AGENT_FAILURES, config }
  }

  const rule = RULES.find((r) => r.test(node.name, node))
  if (rule) return { what: rule.what, failures: rule.failures, config }

  const d = CATEGORY_DEFAULT[cat] || CATEGORY_DEFAULT.code
  return { what: d.what, failures: d.failures, config }
}
