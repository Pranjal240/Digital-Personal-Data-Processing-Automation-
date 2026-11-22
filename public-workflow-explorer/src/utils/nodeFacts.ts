/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Real facts read from each exported node, so a node card shows what it actually does
 * (the first lines of its code, its SQL, its HTTP route, its condition) instead of a label.
 */

import type { WorkflowNode } from '../types/workflow'

export interface NodeFacts {
  /** Short monospace lines shown inside the card. */
  lines: string[]
  /** Small key/value readouts for the footer. */
  meta: { k: string; v: string }[]
  /** Resilience markers read from the node settings. */
  retry?: number
  errorOut?: boolean
  /** Number of source lines for code nodes. */
  loc?: number
}

const clip = (s: string, n = 44) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const stripExpr = (s: unknown) => String(s ?? '').replace(/^=\s*/, '').replace(/^\{\{\s*|\s*\}\}$/g, '').trim()

const OPS: Record<string, string> = {
  true: 'is true',
  false: 'is false',
  equals: '==',
  notEquals: '!=',
  lte: '<=',
  gte: '>=',
  lt: '<',
  gt: '>',
  contains: 'contains',
  exists: 'exists',
}

export function nodeFacts(n: WorkflowNode): NodeFacts {
  const p = (n.parameters || {}) as Record<string, any>
  const any = n as any
  const out: NodeFacts = { lines: [], meta: [] }

  if (any.retryOnFail) out.retry = any.maxTries ?? 3
  if (any.onError === 'continueErrorOutput') out.errorOut = true

  const t = n.type.split('.').pop() || ''

  switch (t) {
    case 'code': {
      const src = String(p.jsCode || '')
      const rows = src.split('\n')
      out.loc = rows.length
      out.lines = rows
        .map((r) => r.trim())
        .filter((r) => r && !r.startsWith('//'))
        .slice(0, 3)
        .map((r) => clip(r, 40))
      out.meta.push({ k: 'js', v: `${rows.length} lines` })
      break
    }
    case 'postgres': {
      const q = String(p.query || '')
      const first = q.split('\n').map((r) => r.trim()).find(Boolean) || ''
      out.lines = [clip(first.replace(/\s+/g, ' '), 42)]
      const tables = Array.from(new Set([...q.matchAll(/\b(?:INTO|FROM|UPDATE|JOIN)\s+([a-z_]+)/gi)].map((m) => m[1].toLowerCase())))
      out.meta.push({ k: 'op', v: String(p.operation || 'query') })
      if (tables.length) out.meta.push({ k: 'tbl', v: clip(tables.slice(0, 3).join(', '), 28) })
      break
    }
    case 'httpRequest': {
      const url = stripExpr(p.url).replace(/^https?:\/\/[^/]+/, '')
      out.lines = [`${String(p.method || 'GET').toUpperCase()} ${clip(url, 34)}`]
      const to = p.options?.timeout
      if (to) out.meta.push({ k: 'timeout', v: `${Math.round(Number(to) / 1000)}s` })
      if (p.contentType) out.meta.push({ k: 'body', v: String(p.contentType).replace('multipart-form-data', 'multipart') })
      break
    }
    case 'webhook':
      out.lines = [`${p.httpMethod || 'POST'} /webhook/${p.path || ''}`]
      out.meta.push({ k: 'auth', v: String(p.authentication || 'none').replace('headerAuth', 'header') })
      break
    case 'respondToWebhook':
      out.lines = [`HTTP ${p.options?.responseCode ?? 200} ${p.respondWith || 'json'}`]
      break
    case 'if': {
      const c = p.conditions?.conditions?.[0]
      if (c) {
        const left = clip(stripExpr(c.leftValue), 26)
        const op = OPS[c.operator?.operation] || c.operator?.operation || '?'
        const right = c.operator?.singleValue ? '' : ` ${c.rightValue}`
        out.lines = [`${left} ${op}${right}`]
      }
      break
    }
    case 'switch': {
      const rules = p.rules?.values || []
      out.lines = rules.slice(0, 4).map((r: any) => String(r.outputKey || 'route'))
      out.meta.push({ k: 'rules', v: String(rules.length) })
      break
    }
    case 'agent':
      out.meta.push({ k: 'prompt', v: String(p.promptType || 'define') })
      break
    case 'lmChatGoogleGemini':
      out.lines = [String(p.modelName || '').replace('models/', '')]
      break
    case 'lmChatOpenRouter':
      out.lines = [clip(String(p.model || ''), 34)]
      if (p.options?.temperature !== undefined) out.meta.push({ k: 'temp', v: String(p.options.temperature) })
      if (p.options?.maxTokens) out.meta.push({ k: 'max', v: String(p.options.maxTokens) })
      break
    case 'toolCode':
      out.lines = [`${p.name || 'tool'}()`]
      break
    case 'memoryPostgresChat':
      out.lines = ['key: tenant__project__job']
      out.meta.push({ k: 'window', v: String(p.contextWindowLength ?? '-') + ' msgs' })
      break
    case 'gmail':
      out.lines = [clip(stripExpr(p.subject).replace(/\{\{.*?\}\}/g, '…'), 42)]
      break
    case 'wait':
      out.lines = [`resume: ${p.resume || 'webhook'}`]
      out.meta.push({ k: 'fields', v: String(p.formFields?.values?.length ?? 0) })
      break
    case 'stopAndError':
      out.lines = ['throws, error workflow runs']
      break
    case 'errorTrigger':
      out.lines = ['any failed execution']
      break
    default:
      break
  }
  return out
}

/** Stable pseudo-random generator so simulated numbers are the same every run. */
export function seeded(id: string): () => number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}
