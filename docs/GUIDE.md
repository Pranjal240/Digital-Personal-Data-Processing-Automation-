# User guide

How to run the system, send it a document and get reports back.

> This produces a technical draft for human review. It is not legal advice and it does not make an organisation compliant by itself. Read [Before you use real documents](#before-you-use-real-documents) first.

## 1. What you are running

| Part | What it does | Where it runs |
|---|---|---|
| n8n workflow (`n8n/workflow.json`) | Runs the steps and the AI agents | Docker, port 5678 |
| PostgreSQL (`database/`) | Job state, evidence, DPDP catalogue, audit history | Docker, port 5432 |
| FastAPI backend (`backend/`) | Reads files, masks identifiers, builds reports | Your machine, port 8000 |
| Explorer (`public-workflow-explorer/`) | Read-only picture of the workflow | Optional, see the last section |

There is no upload screen. Documents arrive through a webhook, and approval happens through an email link and a form.

## 2. What you need

- Docker Desktop (or your own PostgreSQL 15+ and n8n, see [Without Docker](#without-docker))
- Python 3.10 or newer
- A Google Gemini API key (main model)
- An OpenRouter API key (fallback model)
- A Gmail account with a Google Cloud OAuth client (approval and report emails)

## 3. Set it up

Commands are for Windows PowerShell, run from the repository folder. On macOS or Linux use `cp` instead of `Copy-Item` and `source venv/bin/activate`.

### Step 1: get the code

```powershell
git clone https://github.com/Pranjal240/Digital-Personal-Data-Processing-Automation-.git
```

```powershell
cd Digital-Personal-Data-Processing-Automation-
```

### Step 2: create your settings file

```powershell
Copy-Item backend/.env.example backend/.env
```

Open `backend/.env` and replace both placeholders:

- `DPDP_BACKEND_API_KEY`: any long random string.
- `POSTGRES_PASSWORD`: a database password. Put the same password inside `DATABASE_URL`.

Use letters and digits only. Never commit this file (it is already ignored by Git).

### Step 3: start the database and n8n

```powershell
docker compose --env-file backend/.env up -d
```

On the first start the database tables and the DPDP requirement catalogue are loaded for you.

### Step 4: start the backend

```powershell
cd backend
```

```powershell
python -m venv venv
```

```powershell
venv\Scripts\Activate.ps1
```

```powershell
pip install -r requirements.txt
```

```powershell
uvicorn main:app --host 127.0.0.1 --port 8000 --env-file .env
```

`--env-file .env` is required. Leave this window open. On Linux, use `--host 0.0.0.0` so the n8n container can reach it, and block port 8000 from the outside with your firewall.

### Step 5: check the installation

In a second terminal, in the `backend` folder with the virtual environment active:

```powershell
python smoke_test.py
```

It uploads the included sample PDF, checks masking, builds reports and records a test error. You should see `ALL CHECKS PASSED`. It needs no AI keys. It leaves test rows under the tenant `smoke_test`.

### Step 6: add credentials in n8n

Open http://localhost:5678 and create the owner account. Under **Credentials**, create these five **with exactly these names**, so the workflow can find them:

| Name | Type | Values |
|---|---|---|
| `Header Auth account` | Header Auth | Name: `X-API-Key`. Value: your `DPDP_BACKEND_API_KEY` |
| `Postgres account` | Postgres | Host `postgres`, port `5432`, database `dpdp`, user `dpdp`, password: your `POSTGRES_PASSWORD`, SSL off |
| `Google Gemini(PaLM) Api account` | Google Gemini (PaLM) API | Your Gemini API key |
| `OpenRouter account` | OpenRouter | Your OpenRouter API key |
| `Gmail account` | Gmail OAuth2 | Client ID and secret from Google Cloud. Enable the Gmail API and add the redirect URL that n8n shows |

### Step 7: import the workflow

1. Create a new workflow, open the **...** menu and choose **Import from File**.
2. Select `n8n/workflow.json`.
3. If any node shows a warning triangle, open it and select the matching credential.

### Step 8: set your email address

The file ships with the placeholder `reviewer@example.com`. Nobody receives anything until you change it.

- `Gmail: Send Approval Questionnaire` → **To**: the person who approves.
- `Gmail: Send Final Confirmation & Reports` → **To**: whoever receives the reports.
- Optional: search the code nodes for `reviewer@example.com` (the default reviewer name recorded in the audit trail).

### Step 9: publish

Press **Publish** (called **Active** in older n8n versions). The workflow contains its own Error Trigger, so n8n uses it as the error handler for published runs. No extra setting is needed.

## 4. Use it

### Send a document

From the repository folder, replace `YOUR_KEY` and run:

```powershell
curl.exe -X POST http://localhost:5678/webhook/dpdp-upload -H "X-API-Key: YOUR_KEY" -F "file=@DPDP_Synthetic_DPA_Test.pdf;type=application/pdf" -F "tenant_id=acme" -F "project_id=trial" -F "client_name=Acme" -F "external_llm_consent=true"
```

| Field | Required | Notes |
|---|---|---|
| `file` | yes | `pdf`, `docx`, `xlsx`, `csv`, `txt` or `md`, up to 15 MB. Scanned pages are not read (no OCR) |
| `external_llm_consent` | yes | Must be `true`. It confirms that document excerpts may be sent to Gemini and OpenRouter |
| `tenant_id` | recommended | Letters, digits, `_`, `-`. Defaults to `default_tenant` |
| `project_id` | recommended | Same rules. Defaults to `default_project` |
| `client_name` | no | Shown on the reports |

Answers:

- `202` with a `job_id`: accepted, processing continues in the background.
- `400` with a list of `errors`: the request was refused. Nothing was stored.
- `403`: wrong or missing `X-API-Key`.

### What happens next

1. Text is extracted, identifiers are masked and evidence chunks are stored.
2. Agent 0 plans. Agents 1 to 6 analyse the document, find personal data, list processing activities, map data flows, compare with DPDP requirements and assess risk. If a main model fails, a fallback agent takes over.
3. Agent 7 checks quality and can send work back, at most twice.
4. Diagrams (Mermaid text) are generated and Agent 8 writes a briefing.
5. The reviewer gets an email with a review document and a button to a form: **Yes**, **No - Request Changes** or **No - Reject**. At most two rounds of changes.
6. After **Yes**, reports are built and emailed.

### Where the results are

Reports (JSON, CSV, Excel, PDF, Word) are written to `backend/exports/<tenant>/<project>/<job_id>/` and sent by email.

To see job status:

```powershell
docker compose --env-file backend/.env exec postgres psql -U dpdp -d dpdp -c "select job_id, status, updated_at from job_state order by updated_at desc limit 10"
```

Failures are recorded in the table `document_processing_errors`, and each run is visible under **Executions** in n8n.

### Letting someone else approve

The approval link starts with `http://localhost:5678`, so it only opens on the machine running n8n. To send it to others, host n8n behind HTTPS and add `WEBHOOK_URL: https://your-n8n-address/` under the `n8n` service in `docker-compose.yml`.

## 5. Settings that matter

| Setting | Where | Effect |
|---|---|---|
| `DPDP_BACKEND_API_KEY` | backend **and** n8n | Shared secret. The workflow's code nodes also read it |
| `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` | n8n | Required, or the DPDP mapping step fails. Docker Compose sets it for you |
| `DATABASE_URL`, `DPDP_EXPORT_DIR` | backend | Database connection and report folder |
| `DPDP_REDACT_PII_BEFORE_LLM` | n8n | `true` by default. Keep it on |
| `DPDP_MAX_FILE_MB` | n8n | Upload limit, default 15 |
| `POSTGRES_PORT`, `N8N_PORT` | `backend/.env` | Change if 5432 or 5678 is taken (update `DATABASE_URL` too) |

**To change AI models**, open the model nodes in n8n. The defaults are `gemini-3.1-flash-lite` and a free OpenRouter model. Other `DPDP_MODEL_*` names you may see in the code have no effect.

## Without Docker

1. Create an empty PostgreSQL 15+ database. Run `database/01_fresh_install.sql`, then `database/03_seed_dpdp_catalogue.sql`.
2. Point `DATABASE_URL` at it.
3. Start n8n with `DPDP_BACKEND_API_KEY` and `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` in its environment.
4. The workflow calls the backend at `http://host.docker.internal:8000`. If n8n runs directly on the same machine, change that address to `http://127.0.0.1:8000` in these nodes: the three `FastAPI:` nodes, `Parse & Validate A5`, `Tool: Retrieve DPDP Requirements` and `Tool: Retrieve DPDP Requirements1`.

## Upgrading an older install

- Database created with an earlier `01_fresh_install.sql`: back it up, run `database/06_upgrade_existing_install.sql`, then `database/03_seed_dpdp_catalogue.sql`.
- Original first-version (18 table) database: back it up, run `02_existing_database_migration.sql`, then `03`, then check with `04_validation_tests.sql`.
- Re-import `n8n/workflow.json`. `external_llm_consent=true` must now be sent with every upload.

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| `Backend API key is not configured` (503) | Backend started without `--env-file .env` |
| `Cannot access DPDP_BACKEND_API_KEY` or it is missing | n8n lacks the variable or `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` |
| `value too long for type character varying(32)` while seeding | Old schema. Run `06_upgrade_existing_install.sql`, then `03` |
| `savepoint "sp_fmt_check" does not exist` | Old backend code. Update the repository |
| `external_llm_consent=true is required` | Add that form field |
| `403 Authorization data is wrong` | `X-API-Key` header does not match the n8n credential |
| Run fails at an agent with a connection or model error | Check the Gemini and OpenRouter keys and that the model names still exist |
| n8n cannot reach the backend | Backend not running, or on Linux not started with `--host 0.0.0.0` |
| Changed `POSTGRES_PASSWORD` but login fails | The password is set only on first start. `docker compose --env-file backend/.env down -v` resets it and **deletes all database data** |
| No email arrives | Recipient is still `reviewer@example.com`, or the Gmail credential is not connected |

## Before you use real documents

- **Excerpts leave your network.** They go to Google (Gemini) and, on fallback, OpenRouter. The default fallback is a free model. Read both providers' data policies, or switch to a model you host.
- **Masking is limited** to email addresses, Indian mobile numbers, PAN and 12-digit Aadhaar numbers. Names, addresses and other identifiers are **not** masked.
- **Original values are kept** in the `audit_events` table for reviewer inspection. Restrict access to the database and back it up securely.
- **One key does two jobs.** Uploaders use the same secret as the backend. To separate them, create a second Header Auth credential and select it on the webhook node.
- **Local only by default.** Do not expose n8n or the backend to the internet without HTTPS and access control.
- The DPDP catalogue is a short starter list. Have counsel check legal applicability and commencement dates.

## Optional: the workflow explorer

A [hosted copy](https://pranjal240.github.io/Digital-Personal-Data-Processing-Automation-/) is online. To run it yourself you need Node.js 20 or newer:

```powershell
cd public-workflow-explorer
```

```powershell
npm install
```

```powershell
npm run dev
```

It never connects to your backend and processes no documents. Run times, tokens and costs shown in its simulator are made-up illustrations.
