/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React, { useMemo } from 'react'
import { TriangleAlert, Wrench } from 'lucide-react'
import type { AgentInfo, WorkflowNode } from '../../types/workflow'
import { knowledgeFor } from '../../utils/flowKnowledge'

interface Props {
  node: WorkflowNode
  agent?: AgentInfo | null
  /** Names of attached model / memory / tool nodes used right now. */
  uses?: string[]
  /** Open every failure by default (used when the step itself failed). */
  openAll?: boolean
}

const h3 = 'mt-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide'

/** What a step does, how it can fail, how the workflow handles it and how to build it. */
export const KnowledgeView: React.FC<Props> = ({ node, agent, uses, openAll }) => {
  const k = useMemo(() => knowledgeFor(node, agent), [node, agent])

  return (
    <div>
      <h3 className={h3} style={{ color: 'var(--text-3)', marginTop: 0 }}>
        What happens here
      </h3>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
        {k.what}
      </p>

      {uses && uses.length > 0 && (
        <>
          <h3 className={h3} style={{ color: 'var(--text-3)' }}>
            <Wrench size={12} aria-hidden /> Uses
          </h3>
          <ul className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
            {uses.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </>
      )}

      <h3 className={h3} style={{ color: 'var(--text-3)' }}>
        <TriangleAlert size={12} aria-hidden /> How this step can fail
      </h3>
      <div className="mt-1.5 flex flex-col gap-1.5">
        {k.failures.map((f, i) => (
          <details
            key={`${node.id}-${i}`}
            open={i === 0 || openAll}
            className="rounded-lg"
            style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}
          >
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold" style={{ color: 'var(--text)' }}>
              {f.problem}
            </summary>
            <div className="px-3 pb-3 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
              <p>
                <strong style={{ color: 'var(--ok)' }}>How it is handled.</strong> {f.handling}
              </p>
              <p className="mt-2">
                <strong style={{ color: 'var(--text)' }}>How to build it.</strong>
              </p>
              <code
                className="mt-1 block rounded-md p-2 text-[11px] leading-snug"
                style={{ background: 'var(--surface-2)', fontFamily: 'var(--font-mono)', whiteSpace: 'pre-wrap', userSelect: 'text' }}
              >
                {f.implement}
              </code>
            </div>
          </details>
        ))}
      </div>

      {k.config.length > 0 && (
        <>
          <h3 className={h3} style={{ color: 'var(--text-3)' }}>
            Configured in the export
          </h3>
          <ul className="mt-1 list-disc pl-4 text-xs leading-relaxed" style={{ color: 'var(--text-2)' }}>
            {k.config.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
