/**
 * DPDP AI Automation Workflow Explorer
 * © 2026 Pranjal (Pranjal240). All rights reserved.
 * Licensed under the MIT License.
 */

import React from 'react'
import { Search, Sun, Moon, Maximize2, Minimize2, Download, Menu, CircleHelp } from 'lucide-react'
import { Logo } from '../brand/Logo'

const STAGE_IDS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '09b', '10', '11', '12']

const GithubMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49v-1.7c-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.9.85.09-.67.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.72 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.46.1 2.72.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9v2.82c0 .27.18.59.69.49A10.03 10.03 0 0 0 22 12.25C22 6.58 17.52 2 12 2z" />
  </svg>
)

interface Props {
  onOpenOverview: () => void
  onOpenTechStack: () => void
  onOpenAgentExplorer: () => void
  onOpenPalette: () => void
  onOpenHelp: () => void
  onToggleSidebar: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onDownloadWorkflow: () => void
}

export const TopBar: React.FC<Props> = ({
  onOpenOverview,
  onOpenTechStack,
  onOpenAgentExplorer,
  onOpenPalette,
  onOpenHelp,
  onToggleSidebar,
  isFullscreen,
  onToggleFullscreen,
  theme,
  onToggleTheme,
  onDownloadWorkflow,
}) => (
  <div className="shrink-0 z-50">
  <div className="topstripe" aria-hidden>
    {STAGE_IDS.map((id) => (
      <i key={id} style={{ background: `var(--st-${id})` }} />
    ))}
  </div>
  <header
    className="flex items-center gap-2 sm:gap-3 px-2 sm:px-3 h-12 border-b"
    style={{ background: 'var(--surface)', borderColor: 'var(--hair-strong)' }}
  >
    <button className="btn btn--icon btn--ghost md:hidden" onClick={onToggleSidebar} aria-label="Open index">
      <Menu size={18} aria-hidden />
    </button>

    <div className="flex items-center gap-2.5 shrink-0">
      <Logo size={28} />
      <div className="min-w-0 leading-none hidden sm:block">
        <div className="text-[14px] font-bold tracking-tight whitespace-nowrap">DPDP Explorer</div>
        <div className="mono text-[9.5px] mt-1 hidden sm:block tracking-wider" style={{ color: 'var(--ink-3)' }}>
          N8N MULTI-AGENT WORKFLOW
        </div>
      </div>
    </div>

    <nav className="hidden lg:flex items-center ml-4" aria-label="Library">
      {[
        ['Overview', onOpenOverview],
        ['Agents', onOpenAgentExplorer],
        ['Stack', onOpenTechStack],
      ].map(([label, fn]) => (
        <button key={label as string} className="btn btn--ghost" onClick={fn as () => void}>
          {label as string}
        </button>
      ))}
    </nav>

    <button
      className="btn flex-1 max-w-md mx-auto justify-between !font-normal"
      onClick={onOpenPalette}
      style={{ color: 'var(--ink-3)', background: 'var(--surface-2)' }}
      aria-label="Search nodes, agents, scenarios and actions"
    >
      <span className="flex items-center gap-2 min-w-0">
        <Search size={14} aria-hidden />
        <span className="truncate"><span className="sm:hidden">Search</span><span className="hidden sm:inline">Search nodes, agents, scenarios</span></span>
      </span>
      <span className="hidden sm:flex gap-1">
        <span className="kbd">Ctrl</span>
        <span className="kbd">K</span>
      </span>
    </button>

    <div className="flex items-center gap-1 shrink-0">
      <button className="btn btn--ghost hidden md:inline-flex" onClick={onDownloadWorkflow} title="Download the sanitized workflow JSON">
        <Download size={14} aria-hidden /> Export
      </button>
      <a
        className="btn btn--ghost hidden md:inline-flex"
        href="https://github.com/Pranjal240/Digital-Personal-Data-Processing-Automation-"
        target="_blank"
        rel="noreferrer"
      >
        <GithubMark /> GitHub
      </a>
      <button className="btn btn--icon btn--ghost" onClick={onOpenHelp} aria-label="Keyboard shortcuts and legend" title="Shortcuts and legend (?)">
        <CircleHelp size={16} aria-hidden />
      </button>
      <button className="btn btn--icon btn--ghost hidden sm:inline-flex" onClick={onToggleFullscreen} aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
        {isFullscreen ? <Minimize2 size={16} aria-hidden /> : <Maximize2 size={16} aria-hidden />}
      </button>
      <button className="btn btn--icon" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to day theme' : 'Switch to night theme'} title={theme === 'dark' ? 'Day theme' : 'Night theme'}>
        {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
      </button>
    </div>
  </header>
  </div>
)
