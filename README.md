# DPDP AI Automation System

[![GitHub Pages](https://img.shields.io/badge/Live%20Demo-Interactive%20Workflow%20Explorer-6366f1?style=for-the-badge&logo=react)](https://pranjal240.github.io/Digital-Personal-Data-Processing-Automation-/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![n8n](https://img.shields.io/badge/Orchestrator-n8n%20Self--Hosted-ea4b71?style=for-the-badge&logo=n8n)](https://n8n.io)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2015+-336791?style=for-the-badge&logo=postgresql)](https://www.postgresql.org)

An enterprise multi-agent automation platform designed for compliance with the **India Digital Personal Data Protection (DPDP) Act, 2023**. The system automates document intake, text and table extraction, personal data identification, a processing activities register, data flow mapping, DPDP requirement mapping, privacy risk assessment, quality checks with limited self-correction, and human review before reports are released.

It drafts work for a person to review. It is not legal advice and not a compliance certificate.

---

## 🚀 Quick start

You need Docker, Python 3.10+, a Gemini key, an OpenRouter key and a Gmail OAuth client.

```powershell
Copy-Item backend/.env.example backend/.env
```

Set the two secrets in `backend/.env`, then start the database and n8n:

```powershell
docker compose --env-file backend/.env up -d
```

Start the backend (see the guide for the virtual environment):

```powershell
cd backend; pip install -r requirements.txt; uvicorn main:app --port 8000 --env-file .env
```

**👉 The [user guide](docs/GUIDE.md) covers the rest: n8n credentials, importing the workflow, sending a document, approving it, troubleshooting and data privacy.**

---

## 🌐 Live Interactive Architecture Explorer

Explore the production n8n multi-agent architecture directly in your browser without credentials or backend access:

👉 **[Launch Interactive Workflow Explorer](https://pranjal240.github.io/Digital-Personal-Data-Processing-Automation-/)**

### Explorer Capabilities
- **Interactive Node Canvas:** Pan, zoom, inspect, and search across all 106 production nodes in four views: Vertical (stages top to bottom), Horizontal (stages left to right), Authored (the original n8n layout) and Free (drag anything, wires follow).
- **Path Tracing:** Click any step to light up everything that comes before it and everything that can happen after it. Switch between Before, After and Both, or press Run from here.
- **Flow Simulator:** Play eight real scenarios on the actual wiring: happy path, bad upload, LLM outage with fallback agents, extraction failure, QA self-correction, human revision, rejection and revision-limit. Every step shows what it does, how it can fail, how the workflow handles it and how to build it in n8n.
- **Technical Node Shapes:** Nodes follow the n8n canvas: icon tiles with the name underneath (Gmail, PostgreSQL, FastAPI, Webhook, Code, If, Switch, Wait), wide agent cards with Model, Memory and Tools sockets plus a badge for what each agent does, and round icons for Gemini, OpenRouter, memory and tools. The detail line under each name is read from the export.
- **Run Log and Live Totals:** The simulator keeps a clock, a step log and running token, cost, fallback and failure counters (simulated values, labelled as such).
- **Command Palette, Shortcuts, Deep Links:** Press Ctrl+K to jump anywhere, use Space and the arrow keys to drive a run, and copy the URL to share the exact view, node or run step.
- **Live Wires:** Dots travel along every wire in the direction of the data (toggle with Live); a running step adds a glowing wire and a moving token with a trail.
- **Works Offline:** Fonts are bundled. No fonts, scripts or data are fetched from other sites.
- **Node Analysis & Logic Inspector:** View each node's JavaScript code, agent prompts, PostgreSQL queries and HTTP settings in the browser.
- **Specialized AI Agents (A0–A8):** Deep-dive into each specialist agent's prompts, governing rules, and dual-tier model fallback (Gemini + OpenRouter).
- **Static and sanitized:** a read-only page with no credentials or private addresses. It never touches your backend.

---

## 🏛️ System Architecture

The automation operates across 12 sequential pipeline stages:

```
[Document Ingestion] ────────> [Extraction & Evidence Store] ────────> [Agent 0: Orchestrator]
 (Header Auth Webhook)           (PyMuPDF / Chunking / SHA-256)         (Execution Planning)
                                                                                  │
┌─────────────────────────────────────────────────────────────────────────────────┘
│
├──> [Agent 1: Document Intelligence] ───> Contractual clause and role extraction
├──> [Agent 2: Personal Data ID]      ───> Data categories & Data Principal classification
├──> [Agent 3: RoPA Register Builder] ───> Records of Processing Activities
├──> [Agent 4: Data Flow Analysis]    ───> Directed entity & data boundary topology
├──> [Agent 5: DPDP Mapping]          ───> Statutory requirement benchmarking
├──> [Agent 6: Risk & Gap Assessment] ───> Privacy risks, retention gaps & scoring
│
└─> [Agent 7: QA & Evidence Review] ────> Deterministic cross-checks & validation
         │
         ├── [QA Failed] ───────────────> Autonomous Retry Loop (Max 2 Attempts via Switch Router)
         │                                  (Re-routes targeted feedback to A3, A4, A5, or A6)
         │
         └── [QA Passed] ───────────────> [Mermaid DFD Generation (Row 09B)]
                                                        │
┌───────────────────────────────────────────────────────┘
│
└──> [Agent 8: Pre-Approval Briefing] ──> Executive 4-point briefing synthesis
         │
         └──> [Human Review Gate] ───────> n8n Wait Form + HTML/DOC Review Package + Gmail
                   │
                   ├── [Revision Needed] ─> Human Revision Loop (Max 2 Attempts via Switch)
                   ├── [Rejected] ────────> Terminal rejection audit in PostgreSQL
                   └── [Approved] ────────> [FastAPI Export] (JSON, CSV, Excel, PDF, Word)
```

---

## 🤖 The Multi-Agent Pipeline (A0–A8)

| Agent | Responsibility | Primary LLM | Fallback LLM | Key Verification Tools |
|:---:|---|---|---|---|
| **A0** | **Orchestrator / Planner:** Formulates phased execution plan based on document characteristics. | Google Gemini | OpenRouter | `retrieve_document_metadata`, Scoped Postgres Memory |
| **A1** | **Document Intelligence:** Legal contract clause parser & entity classifier (Fiduciary vs. Processor). | Google Gemini | OpenRouter | `search_evidence` |
| **A2** | **Personal Data ID:** Personal data elements classifier and Data Principal categories identifier. | Google Gemini | OpenRouter | `search_evidence` |
| **A3** | **Processing Activities:** Builds a register of processing activities with purposes and retention. | Google Gemini | OpenRouter | `search_evidence`, QA Revision Gate |
| **A4** | **Data Flow Analysis:** Directed topology mapper modeling entity boundaries and data flows. | Google Gemini | OpenRouter | `search_evidence`, `retrieve_processing_activities` |
| **A5** | **DPDP Compliance Mapping:** Benchmarks evidenced clauses against India DPDP Act 2023 catalogue. | Google Gemini | OpenRouter | `search_evidence`, `retrieve_dpdp_requirements_catalogue` |
| **A6** | **Risk & Gap Assessment:** Evaluates compliance gaps, unlisted sub-processors, and severity scores. | Google Gemini | OpenRouter | `search_evidence`, QA Revision Gate |
| **A7** | **QA & Evidence Review:** Senior reviewer gatekeeper with automated 2-cycle self-correction loop. | Google Gemini | OpenRouter | `cross_verify_package` (Deterministic cross-check) |
| **A8** | **Pre-Approval Briefing:** Executive review briefing synthesis for human compliance reviewer. | Google Gemini | OpenRouter | Direct HTML/Word Review Doc Builder |

---

## 📁 Repository Structure

```
├── docs/GUIDE.md                   # Setup and usage guide
├── docker-compose.yml              # Local PostgreSQL + n8n
├── backend/
│   ├── main.py                     # FastAPI service: extraction, masking, reports
│   ├── smoke_test.py               # Checks a running install end to end
│   ├── requirements.txt
│   └── .env.example                # Settings template
├── database/
│   ├── 01_fresh_install.sql        # Schema (PostgreSQL 15+)
│   ├── 02_existing_database_migration.sql
│   ├── 03_seed_dpdp_catalogue.sql  # Starter DPDP requirement catalogue
│   ├── 04_validation_tests.sql
│   ├── 05_rollback_and_recovery.sql
│   └── 06_upgrade_existing_install.sql
├── n8n/workflow.json               # The 106-node workflow
├── public-workflow-explorer/       # Read-only React viewer (GitHub Pages)
└── .github/workflows/deploy.yml    # Publishes the explorer
```

---

## 🛡️ Security Audit (explorer)

```bash
cd public-workflow-explorer
npm run security-audit
```

---

## 📄 License & Attribution
Created and maintained by **Pranjal ([@Pranjal240](https://github.com/Pranjal240))**.  
Licensed under the MIT License.


