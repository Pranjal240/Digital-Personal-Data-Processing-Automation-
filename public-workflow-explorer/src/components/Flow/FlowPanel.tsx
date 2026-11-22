/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Flow simulator: pick a scenario, play it, and read what happens at every step,
 * how it can fail, how the workflow absorbs the failure and how to build it.
 */

import React from 'react'
import {
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Crosshair,
  LifeBuoy,
  Route,
  CircleCheck,
  CircleX,
  Hourglass,
  Layers,
} from 'lucide-react'
import type { FlowSimulation } from '../../hooks/useFlowSimulation'
import { SPEEDS } from '../../hooks/useFlowSimulation'
import type { AgentInfo, WorkflowNode } from '../../types/workflow'
import { KnowledgeView } from './KnowledgeView'
import type { StepStatus } from '../../utils/flowScenarios'

interface Props {
  sim: FlowSimulation
  idToNode: Map<string, WorkflowNode>
  agents: AgentInfo[]
  onSelectNode: (id: string) => void
}

const TONE_LABEL = { ok: 'Success', warn: 'Recovers', error: 'Fails' } as const

const statusMeta: Record<StepStatus, { label: string; cls: string; icon: React.ReactNode }> = {
  run: { label: 'Running', cls: 'text-[var(--running)]', icon: <Play size={13} aria-hidden /> },
  wait: { label: 'Waiting for a person', cls: 'text-[var(--wait)]', icon: <Hourglass size={13} aria-hidden /> },
  fail: { label: 'Step failed', cls: 'text-[var(--fail)]', icon: <CircleX size={13} aria-hidden /> },
  recover: { label: 'Fallback took over', cls: 'text-[var(--warn)]', icon: <LifeBuoy size={13} aria-hidden /> },
  end: { label: 'Run finished', cls: 'text-[var(--ok)]', icon: <CircleCheck size={13} aria-hidden /> },
  'error-end': { label: 'Run ended with an error', cls: 'text-[var(--fail)]', icon: <CircleX size={13} aria-hidden /> },
}

const dotColor: Record<StepStatus, string> = {
  run: 'var(--ok)',
  wait: 'var(--wait)',
  fail: 'var(--fail)',
  recover: 'var(--warn)',
  end: 'var(--ok)',
  'error-end': 'var(--fail)',
}

export const FlowPanel: React.FC<Props> = ({ sim, idToNode, agents, onSelectNode }) => {
  const step = sim.current
  const node = step ? idToNode.get(step.nodeId) : undefined
  const agent = node?._meta.agentId ? agents.find((a) => a.id === node._meta.agentId) : null
  const meta = step ? statusMeta[step.status] : null
  const usedSupport = step?.supportIds.map((id) => idToNode.get(id)?.name).filter(Boolean) as string[] | undefined

  const total = sim.steps.length
  const done = step ? sim.index + 1 : 0

  return (
    <aside
      className="wf-panel flex flex-col min-h-0 lg:w-[400px] lg:shrink-0 h-[48%] lg:h-auto order-2 lg:order-1 border-t lg:border-t-0 lg:border-r"
      aria-label="Flow simulator"
      style={{ boxShadow: 'none', borderRadius: 0 }}
    >
      {/* header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Route size={16} aria-hidden style={{ color: 'var(--trace-self)' }} />
          <h2 className="text-sm font-bold truncate">Flow simulator</h2>
        </div>
        <button className="wf-btn wf-btn--icon wf-btn--sm" onClick={sim.close} aria-label="Close flow simulator" title="Close">
          <X size={15} aria-hidden />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
        {/* scenarios */}
        <div role="radiogroup" aria-label="Scenario" className="flex flex-wrap gap-1.5">
          {sim.scenarios.map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={sim.scenario.id === s.id}
              onClick={() => sim.setScenario(s.id)}
              className="wf-btn wf-btn--sm"
              data-on={sim.scenario.id === s.id ? 'true' : undefined}
              title={s.tagline}
            >
              {s.title}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs" style={{ color: 'var(--text-2)' }}>
          <strong style={{ color: 'var(--text)' }}>{TONE_LABEL[sim.scenario.tone]}.</strong> {sim.scenario.tagline}
        </p>

        <label className="mt-3 flex items-start gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
          <input
            type="checkbox"
            checked={sim.outage}
            onChange={(e) => sim.setOutage(e.target.checked)}
            className="mt-0.5 h-4 w-4"
            style={{ accentColor: 'var(--trace-self)' }}
          />
          <span>
            <strong style={{ color: 'var(--text)' }}>Simulate an LLM outage.</strong> Every agent fails on its Gemini model and the
            OpenRouter fallback agent takes over.
          </span>
        </label>

        {/* transport */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Playback">
          <button className="wf-btn wf-btn--icon" onClick={sim.restart} aria-label="Restart from the beginning" title="Restart">
            <RotateCcw size={15} aria-hidden />
          </button>
          <button className="wf-btn wf-btn--icon" onClick={sim.prev} disabled={sim.index <= 0} aria-label="Previous step" title="Previous step">
            <SkipBack size={15} aria-hidden />
          </button>
          <button className="wf-btn wf-btn--primary" onClick={sim.togglePlay} style={{ minWidth: 92 }}>
            {sim.playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
            {sim.playing ? 'Pause' : sim.started && !sim.finished ? 'Resume' : sim.finished ? 'Replay' : 'Play'}
          </button>
          <button
            className="wf-btn wf-btn--icon"
            onClick={sim.next}
            disabled={sim.index >= total - 1}
            aria-label="Next step"
            title="Next step"
          >
            <SkipForward size={15} aria-hidden />
          </button>
          <div className="wf-seg" role="group" aria-label="Speed">
            {SPEEDS.map((v) => (
              <button key={v} aria-pressed={sim.speed === v} onClick={() => sim.setSpeed(v)} style={{ minWidth: 34, justifyContent: 'center' }}>
                {v}x
              </button>
            ))}
          </div>
          <button
            className="wf-btn wf-btn--icon"
            aria-pressed={sim.follow}
            onClick={() => sim.setFollow(!sim.follow)}
            aria-label="Camera follows the running step"
            title="Camera follows the running step"
          >
            <Crosshair size={15} aria-hidden />
          </button>
        </div>

        {/* progress */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--text-3)' }}>
            <span>
              Step {done} of {total}
            </span>
            <span>{sim.finished ? 'Finished' : sim.playing ? 'Playing' : sim.started ? 'Paused' : 'Ready'}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-[3px]" role="list" aria-label="Steps in this scenario">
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
                  title={`${i + 1}. ${n?.name ?? ''}`}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 4,
                    border: i === sim.index ? '2px solid var(--text)' : '1px solid var(--border-strong)',
                    background: reached ? dotColor[s.status] : 'transparent',
                    opacity: reached || i === sim.index ? 1 : 0.7,
                    padding: 0,
                  }}
                />
              )
            })}
          </div>
        </div>

        {/* current step */}
        <div aria-live="polite" className="mt-4">
          {!step && (
            <div className="rounded-lg p-3 text-xs" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-2)' }}>
              Press <strong style={{ color: 'var(--text)' }}>Play</strong> to watch this scenario move through the real workflow. Each step
              lights up its node, the wire it travelled and the model, memory and tools it used. You can also click any square above to jump
              to a step, or select a node on the canvas and press <strong style={{ color: 'var(--text)' }}>Run from here</strong>.
            </div>
          )}

          {step && node && meta && (
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-3)' }}>
                <Layers size={12} aria-hidden /> {node._meta.stage.name}
              </div>
              <button
                className="mt-1 text-left text-base font-bold leading-snug underline-offset-2 hover:underline"
                onClick={() => onSelectNode(node.id)}
                title="Select this node on the canvas"
              >
                {node.name.replace(/^FallBack(\d)/i, 'Fallback Agent $1')}
              </button>
              <div className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${meta.cls}`}>
                {meta.icon}
                {meta.label}
                {step.visit > 1 && <span style={{ color: 'var(--text-3)' }}>(visit {step.visit})</span>}
              </div>

              {step.note && (
                <p
                  className="mt-2 rounded-lg p-2.5 text-xs leading-relaxed"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
                >
                  {step.note}
                </p>
              )}
              {step.hop && (
                <p className="mt-2 text-xs" style={{ color: 'var(--text-3)' }}>
                  No wire is drawn for this hand-over. n8n triggers the Error Workflow by itself.
                </p>
              )}

              <div className="mt-3">
                <KnowledgeView node={node} agent={agent} uses={usedSupport} openAll={step.status === 'fail' || step.status === 'recover'} />
              </div>
            </div>
          )}
        </div>

        {import.meta.env.DEV && sim.warnings.length > 0 && (
          <pre className="mt-3 text-[10px]" style={{ color: 'var(--fail)' }}>
            {sim.warnings.join('\n')}
          </pre>
        )}
      </div>
    </aside>
  )
}
