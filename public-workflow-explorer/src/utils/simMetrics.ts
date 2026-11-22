/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Illustrative timings, token counts and cost for the run log. They are generated from the node id,
 * so they are the same on every run, and the UI labels them as simulated. No real execution data
 * is read or shown.
 */

import type { FlowStep } from './flowScenarios'
import { idToNode } from './graphData'
import { seeded } from './nodeFacts'

export interface StepMetric {
  ms: number
  tokIn: number
  tokOut: number
  cost: number
  /** True when the step waits for a person, so ms is not a compute time. */
  human: boolean
  summary: string
}

export interface RunTotals {
  ms: number
  tokens: number
  cost: number
  fallbacks: number
  failures: number
  steps: number
}

const range = (r: () => number, a: number, b: number) => Math.round(a + r() * (b - a))

export function metricFor(step: FlowStep): StepMetric {
  const n = idToNode.get(step.nodeId)
  const r = seeded(`${step.nodeId}:${step.visit}`)
  const cat = n?._meta.category
  const type = n?.type.split('.').pop() || ''
  const isFallback = !!n && cat === 'agent' && n.name.toLowerCase().startsWith('fallback')

  if (cat === 'agent') {
    const tokIn = range(r, 1100, 4200)
    const tokOut = range(r, 240, 1400)
    const failed = step.status === 'fail'
    const ms = failed ? range(r, 800, 2400) : range(r, 1800, 7200)
    // main agents run on a paid flash model, fallback agents on a free OpenRouter model
    const cost = failed || isFallback ? 0 : (tokIn * 0.1 + tokOut * 0.4) / 1_000_000
    return {
      ms,
      tokIn: failed ? 0 : tokIn,
      tokOut: failed ? 0 : tokOut,
      cost,
      human: false,
      summary: failed ? 'model error, error output fired' : `${isFallback ? 'openrouter' : 'gemini'}  ${tokIn}+${tokOut} tok`,
    }
  }
  if (type === 'wait') return { ms: 240000, tokIn: 0, tokOut: 0, cost: 0, human: true, summary: 'waiting for the reviewer form' }
  if (type === 'httpRequest') {
    const failed = step.status === 'fail'
    return { ms: failed ? 180000 : range(r, 420, 2600), tokIn: 0, tokOut: 0, cost: 0, human: false, summary: failed ? 'timeout after 2 tries' : '200 OK' }
  }
  if (type === 'postgres') return { ms: range(r, 6, 58), tokIn: 0, tokOut: 0, cost: 0, human: false, summary: 'query ok' }
  if (type === 'gmail') return { ms: range(r, 320, 900), tokIn: 0, tokOut: 0, cost: 0, human: false, summary: 'message sent' }
  if (type === 'code') return { ms: range(r, 2, 28), tokIn: 0, tokOut: 0, cost: 0, human: false, summary: 'script ok' }
  return { ms: range(r, 1, 9), tokIn: 0, tokOut: 0, cost: 0, human: false, summary: 'ok' }
}

export function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000)
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`
}

export function totalsUpTo(steps: FlowStep[], index: number): RunTotals {
  const t: RunTotals = { ms: 0, tokens: 0, cost: 0, fallbacks: 0, failures: 0, steps: 0 }
  for (let i = 0; i <= index && i < steps.length; i++) {
    const m = metricFor(steps[i])
    t.steps++
    if (!m.human) t.ms += m.ms
    t.tokens += m.tokIn + m.tokOut
    t.cost += m.cost
    if (steps[i].status === 'recover') t.fallbacks++
    if (steps[i].status === 'fail' || steps[i].status === 'error-end') t.failures++
  }
  return t
}
