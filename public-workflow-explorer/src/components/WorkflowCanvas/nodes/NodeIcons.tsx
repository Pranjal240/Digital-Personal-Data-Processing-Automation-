/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Node icons in the style of the n8n canvas: a flat glyph in the colour people associate with the
 * service. The marks are simplified redraws made for this viewer; product names and colours belong
 * to their owners and are used only to identify what each step talks to.
 */

import React from 'react'
import {
  Bot,
  Webhook,
  Braces,
  GitBranch,
  Split,
  Hourglass,
  Reply,
  OctagonX,
  Zap,
  Brain,
  Wrench,
  FileText,
  FileSearch,
  Fingerprint,
  Table2,
  Network,
  Scale,
  TriangleAlert,
  ShieldCheck,
  ClipboardCheck,
  Compass,
  LifeBuoy,
  FileUp,
  Paperclip,
  Globe,
  Database,
  type LucideIcon,
} from 'lucide-react'
import type { WorkflowNode } from '../../../types/workflow'

export interface IconSpec {
  /** Colour of the glyph or the badge behind it. */
  color: string
  node: (size: number) => React.ReactNode
  /** Short product name shown in the details panel. */
  product: string
}

const lucide = (Icon: LucideIcon, color: string, product: string, stroke = 2): IconSpec => ({
  color,
  product,
  node: (s) => <Icon size={s} color={color} strokeWidth={stroke} aria-hidden />,
})

/** Gmail: white envelope, red M, blue and green side bands. */
const Gmail: IconSpec = {
  color: '#ea4335',
  product: 'Gmail',
  node: (s) => (
    <svg width={s * 1.15} height={s * 1.15} viewBox="0 0 32 32" aria-hidden>
      <rect x="3" y="7" width="26" height="18" rx="2" fill="#ffffff" stroke="#d3d6db" />
      <path d="M3 9.5 8 13v12H5a2 2 0 0 1-2-2z" fill="#4285f4" />
      <path d="M29 9.5 24 13v12h3a2 2 0 0 0 2-2z" fill="#34a853" />
      <path d="M3.4 8.6 16 18l12.6-9.4" fill="none" stroke="#ea4335" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 13v-3.2l4.6-1.2L29 9.5z" fill="#fbbc04" />
    </svg>
  ),
}

/** Google Gemini: four point spark. */
const Gemini: IconSpec = {
  color: '#4285f4',
  product: 'Google Gemini',
  node: (s) => (
    <svg width={s * 1.1} height={s * 1.1} viewBox="0 0 32 32" aria-hidden>
      <path d="M16 1.5C17.2 10 22 14.8 30.5 16 22 17.2 17.2 22 16 30.5 14.8 22 10 17.2 1.5 16 10 14.8 14.8 10 16 1.5z" fill="#4285f4" />
      <path d="M25.5 3c.4 2.4 1.7 3.7 4 4.1-2.3.4-3.6 1.7-4 4.1-.4-2.4-1.7-3.7-4-4.1 2.3-.4 3.6-1.7 4-4.1z" fill="#9b72cb" />
    </svg>
  ),
}

/** OpenRouter: routes that merge into one arrow. */
const OpenRouter: IconSpec = {
  color: '#6366f1',
  product: 'OpenRouter',
  node: (s) => (
    <svg width={s} height={s} viewBox="0 0 32 32" aria-hidden fill="none" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 22h6c5 0 6-12 11-12h6" />
      <path d="M3 10h6c2.5 0 4 2.6 5.3 5.3" />
      <path d="M17.5 19.5C18.8 21 19.6 22 22 22h4" />
      <path d="m23 6 4 4-4 4" />
      <path d="m23 18 4 4-4 4" />
    </svg>
  ),
}

/** FastAPI: green disc with a white bolt. */
const FastApi: IconSpec = {
  color: '#009688',
  product: 'FastAPI',
  node: (s) => (
    <svg width={s * 1.1} height={s * 1.1} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="14" fill="#009688" />
      <path d="M17.6 6 9.5 17.4h5.2L13.6 26l8.9-12h-5.6z" fill="#ffffff" />
    </svg>
  ),
}

/** PostgreSQL: elephant head on blue. */
const Postgres: IconSpec = {
  color: '#336791',
  product: 'PostgreSQL',
  node: (s) => (
    <svg width={s * 1.1} height={s * 1.1} viewBox="0 0 32 32" aria-hidden>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="#336791" />
      <path
        d="M10 21.5c-.4-5.2.4-11.5 6.4-11.5 4.6 0 7 2.6 7 6.2 0 3-1.5 4.4-3.1 5.3v2.7c0 1.3-1.7 1.8-2.4.7l-1.4-2.3c-1.6.2-2.8-.2-3.7-1.2l-.4 2.6c-.2 1.3-1.9 1.6-2.4.5z"
        fill="#ffffff"
      />
      <circle cx="19.5" cy="14.6" r="1.15" fill="#336791" />
      <path d="M22.2 17.3c1.9.1 3 1.2 3 3.1" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
}

const CODE: IconSpec = lucide(Braces, '#ef6c57', 'JavaScript')
const HTTP: IconSpec = lucide(Globe, '#3b5bdb', 'HTTP')
const WEBHOOK: IconSpec = lucide(Webhook, '#d9480f', 'Webhook')
const IFN: IconSpec = lucide(GitBranch, '#2f9e44', 'If')
const SWITCH: IconSpec = lucide(Split, '#8a7600', 'Switch')
const WAIT: IconSpec = lucide(Hourglass, '#b03a6a', 'Wait')
const RESPOND: IconSpec = lucide(Reply, '#0b7285', 'Respond to Webhook')
const STOP: IconSpec = lucide(OctagonX, '#e03131', 'Stop and Error')
const ERRTRIG: IconSpec = lucide(Zap, '#e03131', 'Error Trigger')
const MEMORY: IconSpec = lucide(Brain, '#7048e8', 'Chat memory')
const TOOL: IconSpec = lucide(Wrench, '#0c8599', 'Code tool')
const AGENT: IconSpec = lucide(Bot, '#495057', 'AI Agent')
const DB: IconSpec = lucide(Database, '#336791', 'Database')

/** What each specialist agent is about, shown as a small badge on the agent icon. */
export const AGENT_BADGE: Record<string, LucideIcon> = {
  A0: Compass,
  A1: FileText,
  A2: Fingerprint,
  A3: Table2,
  A4: Network,
  A5: Scale,
  A6: TriangleAlert,
  A7: ShieldCheck,
  A8: ClipboardCheck,
}
export const FALLBACK_BADGE = LifeBuoy

export function iconFor(raw: WorkflowNode): IconSpec {
  const t = raw.type.split('.').pop() || ''
  const n = raw.name
  switch (t) {
    case 'agent':
      return AGENT
    case 'lmChatGoogleGemini':
      return Gemini
    case 'lmChatOpenRouter':
      return OpenRouter
    case 'memoryPostgresChat':
      return MEMORY
    case 'toolCode':
      return TOOL
    case 'gmail':
      return Gmail
    case 'postgres':
      return Postgres
    case 'httpRequest':
      return n.startsWith('FastAPI') ? FastApi : HTTP
    case 'webhook':
      return /Upload/i.test(n) ? lucide(FileUp, '#d9480f', 'Webhook') : WEBHOOK
    case 'code':
      if (/Pre-Approval|Review Doc/i.test(n)) return lucide(FileText, '#ef6c57', 'JavaScript')
      if (/Attachments/i.test(n)) return lucide(Paperclip, '#ef6c57', 'JavaScript')
      if (/Extraction/i.test(n)) return lucide(FileSearch, '#ef6c57', 'JavaScript')
      return CODE
    case 'if':
      return IFN
    case 'switch':
      return SWITCH
    case 'wait':
      return WAIT
    case 'respondToWebhook':
      return RESPOND
    case 'stopAndError':
      return STOP
    case 'errorTrigger':
      return ERRTRIG
    default:
      return DB
  }
}
