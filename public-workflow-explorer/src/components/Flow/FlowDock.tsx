/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Flow simulator: pick a scenario, play it, read the run log and the live totals, and see how
 * each step can fail, how the workflow handles it and how to build it in n8n.
 */

import React, { useEffect, useMemo, useRef } from 'react'
import { X, Play, Pause, SkipBack, SkipForward, RotateCcw, Crosshair, Route } from 'lucide-react'
import type { FlowSimulation } from '../../hooks/useFlowSimulation'
import { SPEEDS } from '../../hooks/useFlowSimulation'
import type { AgentInfo, WorkflowNode } from '../../types/workflow'
import type { StepStatus } from '../../utils/flowScenarios'
import { formatClock, metricFor, totalsUpTo } from '../../utils/simMetrics'
import { KnowledgeView } from './KnowledgeView'

interface Props {
  sim: FlowSimulation
  idToNode: Map<string, WorkflowNode>
  agents: AgentInfo[]
  onSelectNode: (id: string) => void
}

const TONE = { ok: 'OK', warn: 'RECOVERS', error: 'FAILS' } as const
const TONE_COLOR = { ok: 'var(--ok)', warn: 'var(--warn)', error: 'var(--fail)' } as const

const STATUS: Record<StepStatus, { label: string; color: string; mark: string }> = {
  run: { label: 'Running', color: 'var(--run)', mark: '>' },
  wait: { label: 'Waiting for a person', color: 'var(--wait)', mark: '~' },
  fail: { label: 'Step failed', color: 'var(--fail)', mark: 'x' },
  recover: { label: 'Fallback took over', color: 'var(--warn)', mark: '!' },
  end: { label: 'Run finished', color: 'var(--ok)', mark: '#' },
  'error-end': { label: 'Run ended with an error', color: 'var(--fail)', mark: 'x' },
}

const cell: Record<StepStatus, string> = {
  run: 'var(--ok)',
  wait: 'var(--wait)',
  fail: 'var(--fail)',
  recover: 'var(--warn)',
  end: 'var(--ok)',
  'error-end': 'var(--fail)',
}

const displayName = (n: WorkflowNode) => n.name.replace(/^FallBack(\d)/i, 'Fallback agent $1')

export const FlowPanel: React.FC<Props> = ({ sim, idToNode, agents, onSelectNode }) => {
  const step = sim.current
  const node = step ? idToNode.get(step.nodeId) : undefined
  const agent = node?._meta.agentId ? agents.find((a) => a.id === node._meta.agentId) : null
  const meta = step ? STATUS[step.status] : null
  const uses = step?.supportIds.map((id) => idToNode.get(id)?.name).filter(Boolean) as string[] | undefined
  const total = sim.steps.length
  const totals = useMemo(() => totalsUpTo(sim.steps, sim.index), [sim.steps, sim.index])

  // run log with a running clock
  const log = useMemo(
    () =>
      sim.steps.reduce<{ rows: { i: number; t: number; s: (typeof sim.steps)[number]; m: ReturnType<typeof metricFor>; name: string }[]; clock: number }>(
        (acc, s, i) => {
          const m = metricFor(s)
          acc.rows.push({ i, t: acc.clock, s, m, name: displayName(idToNode.get(s.nodeId)!) })
          return { rows: acc.rows, clock: m.human ? acc.clock : acc.clock + m.ms }
        },
        { rows: [], clock: 0 }
      ).rows,
    [sim.steps, idToNode]
  )

  const logRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    // scroll the log itself, never the whole panel
    const box = logRef.current
    const el = box?.querySelector('[data-now="true"]') as HTMLElement | null
    if (box && el) box.scrollTop = Math.max(0, el.offsetTop - box.clientHeight + el.offsetHeight + 4)
  }, [sim.index])

  const state = sim.finished ? 'FINISHED' : sim.playing ? 'PLAYING' : sim.started ? 'PAUSED' : 'READY'

  return (
    <aside
      className="panel flex flex-col min-h-0 lg:w-[420px] lg:shrink-0 h-[50%] lg:h-auto order-2 lg:order-1 border-0 border-t lg:border-t-0 lg:border-r"
      aria-label="Flow simulator"
      style={{ borderTop: '4px solid var(--signal)' }}
    >
      <div className="flex items-center justify-between gap-2 px-4 h-11 border-b" style={{ borderColor: 'var(--hair)' }}>
        <div className="flex items-center gap-2 min-w-0">
          <Route size={15} aria-hidden />
          <h2 className="text-[13px] font-bold">Flow simulator</h2>
          <span className="tag" style={{ color: sim.playing ? 'var(--run)' : undefined }}>
            {state}
          </span>
        </div>
        <button className="btn btn--sm btn--icon btn--ghost" onClick={sim.close} aria-label="Close flow simulator" title="Close">
          <X size={15} aria-hidden />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {/* scenarios */}
        <div className="p-4 pb-3">
          <div className="eyebrow mb-2">Scenario</div>
          <div role="radiogroup" aria-label="Scenario" className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2">
            {sim.scenarios.map((s) => {
              const on = sim.scenario.id === s.id
              return (
                <button
                  key={s.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => sim.setScenario(s.id)}
                  title={s.tagline}
                  className="text-left px-2.5 py-2 border shrink-0 min-w-[132px] sm:min-w-0"
                  style={{
                    borderColor: on ? 'var(--signal)' : 'var(--hair-strong)',
                    background: on ? 'var(--signal)' : 'var(--surface)',
                    color: on ? 'var(--signal-ink)' : 'var(--ink)',
                    borderLeft: `4px solid ${TONE_COLOR[s.tone]}`,
                    borderRadius: 3,
                  }}
                >
                  <span className="block text-[12px] font-semibold leading-tight">{s.title}</span>
                  <span className="block mono text-[9.5px] mt-1 opacity-70 tracking-wider">{TONE[s.tone]}</span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-[12px]" style={{ color: 'var(--ink-2)' }}>
            {sim.scenario.tagline}
          </p>
          <label className="mt-3 flex items-start gap-2 text-[12px] cursor-pointer" style={{ color: 'var(--ink-2)' }}>
            <input
              type="checkbox"
              checked={sim.outage}
              onChange={(e) => sim.setOutage(e.target.checked)}
              className="mt-0.5 h-4 w-4"
              style={{ accentColor: 'var(--signal)' }}
            />
            <span>
              <strong style={{ color: 'var(--ink)' }}>Simulate an LLM outage.</strong> Every agent fails on Gemini and its OpenRouter fallback takes over.
            </span>
          </label>
        </div>

        {/* transport */}
        <div className="px-4 pb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Playback">
          <button className="btn btn--icon" onClick={sim.restart} aria-label="Restart from the beginning" title="Restart">
            <RotateCcw size={14} aria-hidden />
          </button>
          <button className="btn btn--icon" onClick={sim.prev} disabled={sim.index <= 0} aria-label="Previous step" title="Previous step (Left)">
            <SkipBack size={14} aria-hidden />
          </button>
          <button className="btn btn--signal" onClick={sim.togglePlay} style={{ minWidth: 96 }} title="Play or pause (Space)">
            {sim.playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
            {sim.playing ? 'Pause' : sim.finished ? 'Replay' : sim.started ? 'Resume' : 'Play'}
          </button>
          <button className="btn btn--icon" onClick={sim.next} disabled={sim.index >= total - 1} aria-label="Next step" title="Next step (Right)">
            <SkipForward size={14} aria-hidden />
          </button>
          <div className="seg" role="group" aria-label="Speed">
            {SPEEDS.map((v) => (
              <button key={v} aria-pressed={sim.speed === v} onClick={() => sim.setSpeed(v)} style={{ minWidth: 34, justifyContent: 'center', padding: '0 8px' }}>
                {v}x
              </button>
            ))}
          </div>
          <button
            className="btn btn--icon"
            aria-pressed={sim.follow}
            onClick={() => sim.setFollow(!sim.follow)}
            aria-label="Camera follows the running step"
            title="Camera follows the running step"
          >
            <Crosshair size={14} aria-hidden />
          </button>
        </div>

        {/* progress track */}
        <div className="px-4 pb-3">
          <div className="flex items-center justify-between mono text-[10px] tracking-wider" style={{ color: 'var(--ink-3)' }}>
            <span>
              STEP {sim.started ? sim.index + 1 : 0}/{total}
            </span>
            <span>CLOCK {formatClock(totals.ms)}</span>
          </div>
          <div className="mt-1.5 flex gap-px" role="list" aria-label="Steps in this scenario">
            {sim.steps.map((s, i) => {
              const n = idToNode.get(s.nodeId)
              const reached = i <= sim.index
              return (
                <button
                  key={`${s.nodeId}-${i}`}
                  role="listitem"
                  onClick={() => sim.seek(i)}
                  aria-label={`Step ${i + 1}: ${n?.name ?? ''}`}
                  aria-current={i === sim.index ? 'step' : undefined}
                  title={`${i + 1}. ${n ? displayName(n) : ''}`}
                  style={{
                    flex: 1,
                    minWidth: 4,
                    height: 16,
                    padding: 0,
                    border: 0,
                    background: reached ? cell[s.status] : 'var(--surface-3)',
                    outline: i === sim.index ? '2px solid var(--ink)' : 'none',
                    outlineOffset: 1,
                  }}
                />
              )
            })}
          </div>

          <dl className="mt-3 grid grid-cols-4 border" style={{ borderColor: 'var(--hair)' }}>
            {[
              ['Tokens', totals.tokens.toLocaleString()],
              ['Cost', `$${totals.cost.toFixed(4)}`],
              ['Fallbacks', String(totals.fallbacks)],
              ['Failures', String(totals.failures)],
            ].map(([k, v], i) => (
              <div key={k} className="px-2.5 py-2" style={{ borderLeft: i ? '1px solid var(--hair)' : 0 }}>
                <dt className="tag" style={{ fontSize: 9 }}>
                  {k}
                </dt>
                <dd className="mono text-[13px] font-bold mt-1" style={{ color: k === 'Failures' && v !== '0' ? 'var(--fail)' : k === 'Fallbacks' && v !== '0' ? 'var(--warn)' : k === 'Tokens' ? 'var(--signal)' : 'var(--ink)' }}>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 mono text-[9.5px]" style={{ color: 'var(--ink-3)' }}>
            Timings, tokens and cost are simulated for illustration.
          </p>
        </div>

        <div className="rule" />

        {/* current step */}
        <div aria-live="polite" className="p-4">
          {!step && (
            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
              Press <strong style={{ color: 'var(--ink)' }}>Play</strong> to watch this scenario move through the real workflow. Each step lights up its node, the
              wire it travelled and the model, memory and tools it used. Click a square above to jump to a step, or select a node and press{' '}
              <strong style={{ color: 'var(--ink)' }}>Run from here</strong>. Keys: <span className="kbd">Space</span> play, <span className="kbd">←</span>{' '}
              <span className="kbd">→</span> step.
            </p>
          )}

          {step && node && meta && (
            <div>
              <div className="eyebrow">{node._meta.stage.name}</div>
              <button
                className="mt-1.5 text-left text-[17px] font-bold leading-snug underline-offset-4 hover:underline"
                onClick={() => onSelectNode(node.id)}
                title="Select this node on the canvas"
              >
                {displayName(node)}
              </button>
              <div className="mt-1.5 flex items-center gap-2 mono text-[11px] font-bold uppercase tracking-wider" style={{ color: meta.color }}>
                <span aria-hidden>[{meta.mark}]</span>
                {meta.label}
                {step.visit > 1 && <span style={{ color: 'var(--ink-3)' }}>visit {step.visit}</span>}
              </div>

              {step.note && (
                <p className="mt-2.5 p-2.5 text-[12px] leading-relaxed border-l-2" style={{ background: 'var(--surface-2)', borderColor: meta.color, color: 'var(--ink)' }}>
                  {step.note}
                </p>
              )}
              {step.hop && (
                <p className="mt-2 text-[12px]" style={{ color: 'var(--ink-3)' }}>
                  No wire is drawn for this hand-over. n8n starts the Error Workflow by itself.
                </p>
              )}

              <div className="mt-4">
                <KnowledgeView node={node} agent={agent} uses={uses} openAll={step.status === 'fail' || step.status === 'recover'} />
              </div>
            </div>
          )}
        </div>

        <div className="rule" />

        {/* run log */}
        <div className="p-4">
          <div className="eyebrow mb-2">Run log</div>
          <ol ref={logRef} className="runlog max-h-56 overflow-y-auto" aria-label="Run log">
            {log.map((l) => {
              if (l.i > sim.index) return null
              const st = STATUS[l.s.status]
              return (
                <li key={l.i} data-now={l.i === sim.index ? 'true' : undefined}>
                  <span className="t">{formatClock(l.t)}</span>
                  <span style={{ color: st.color }} aria-hidden>
                    {st.mark}
                  </span>
                  <span>
                    {l.name}
                    <span style={{ color: 'var(--ink-3)' }}>
                      {'  '}
                      {l.m.human ? 'waiting' : `${l.m.ms} ms`} - {l.m.summary}
                    </span>
                  </span>
                </li>
              )
            })}
            {!sim.started && (
              <li>
                <span className="t">--:--.---</span>
                <span />
                <span style={{ color: 'var(--ink-3)' }}>no run yet</span>
              </li>
            )}
          </ol>
        </div>

        {import.meta.env.DEV && sim.warnings.length > 0 && (
          <pre className="px-4 pb-4 text-[10px]" style={{ color: 'var(--fail)' }}>
            {sim.warnings.join('\n')}
          </pre>
        )}
      </div>
    </aside>
  )
}
