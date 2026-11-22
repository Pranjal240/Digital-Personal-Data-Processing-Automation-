/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 *
 * Mark: the letter D drawn as a routed wire with three terminals. The wire leaves the stem,
 * curves through the bowl and ends in a node, the same way a run travels through the workflow.
 */

import React from 'react'

export const Logo: React.FC<{ size?: number; className?: string }> = ({ size = 32, className }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" className={className} role="img" aria-label="DPDP Explorer">
    <rect x="1" y="1" width="46" height="46" rx="4" fill="var(--ink)" />
    <path
      d="M15 12V36M15 12H24.5C31.4 12 36 17 36 24C36 31 31.4 36 24.5 36H15"
      fill="none"
      stroke="var(--surface)"
      strokeWidth="3.2"
      strokeLinecap="square"
      strokeLinejoin="round"
    />
    <rect x="11.5" y="8.5" width="7" height="7" fill="var(--signal)" />
    <rect x="11.5" y="32.5" width="7" height="7" fill="var(--signal)" />
    <rect x="32.5" y="20.5" width="7" height="7" fill="var(--signal)" />
  </svg>
)
