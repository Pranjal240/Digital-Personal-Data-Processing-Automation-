"""Checks a running backend and its database end to end, without any AI keys.

    python smoke_test.py                      # uses http://127.0.0.1:8000 and the key in backend/.env
    python smoke_test.py http://host:8000

It writes one clearly named job (tenant "smoke_test") into your database and export folder.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
SAMPLE = HERE.parent / "DPDP_Synthetic_DPA_Test.pdf"


def api_key() -> str:
    key = os.getenv("DPDP_BACKEND_API_KEY", "")
    env_file = HERE / ".env"
    if not key and env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.startswith("DPDP_BACKEND_API_KEY="):
                key = line.split("=", 1)[1].strip().strip('"').strip("'")
    return key


def call(path: str, data: bytes = None, content_type: str = None, key: str = None):
    request = urllib.request.Request(BASE + path, data=data)
    request.add_header("X-API-Key", api_key() if key is None else key)
    if content_type:
        request.add_header("Content-Type", content_type)
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return response.status, json.loads(response.read())
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"{}")


def post_json(path: str, payload: dict):
    return call(path, json.dumps(payload).encode(), "application/json")


def multipart(fields: dict, file_name: str, content: bytes, mime: str):
    boundary = uuid.uuid4().hex
    body = b""
    for name, value in fields.items():
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{file_name}"\r\n'
        f"Content-Type: {mime}\r\n\r\n"
    ).encode()
    body += content + f"\r\n--{boundary}--\r\n".encode()
    return body, f"multipart/form-data; boundary={boundary}"


failures = []


def check(name: str, ok: bool, detail: object = ""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + ("" if ok else f"  -> {str(detail)[:300]}"))
    if not ok:
        failures.append(name)


def main() -> int:
    status, body = call("/health")
    check("backend is up", status == 200 and body.get("status") == "ok", body)

    status, _ = call("/api/v1/catalogue/dpdp", key="wrong-key")
    check("wrong API key is rejected", status == 401, status)

    status, body = call("/api/v1/catalogue/dpdp")
    check("DPDP requirement catalogue is seeded", status == 200 and body.get("count", 0) >= 12, body)

    job = {"tenant_id": "smoke_test", "project_id": "smoke_test", "job_id": f"SMOKE-{int(time.time())}"}
    data, content_type = multipart(job, SAMPLE.name, SAMPLE.read_bytes(), "application/pdf")
    status, extracted = call("/api/v1/extract", data, content_type)
    chunks = extracted.get("chunks") or []
    check("sample PDF is extracted into evidence", status == 200 and len(chunks) > 0, extracted)
    evidence = [chunks[0]["evidence_id"]] if chunks else []

    secrets = ["asha@example.com", "+91 98765 43210", "9123456780", "ABCDE1234F", "2345 6789 0123", "345678901234"]
    pii_job = {**job, "job_id": job["job_id"] + "-PII"}
    text = "\n".join(f"Record {n}: {value} on file." for n, value in enumerate(secrets, 1)).encode()
    data, content_type = multipart(pii_job, "identifiers.txt", text, "text/plain")
    status, masked = call("/api/v1/extract", data, content_type)
    returned = json.dumps(masked.get("chunks"))
    leaked = [value for value in secrets if value in returned]
    check("identifiers are masked before any model sees them", status == 200 and not leaked, leaked or masked)

    package = {
        **job,
        "client_name": "Smoke Test",
        "review_status": "human_approved",
        "evidence_index": chunks[:3],
        "processing_activities_register": [
            {"activity_id": "ACT-001", "business_process": "Payroll", "evidence_ids": evidence}
        ],
        "personal_data_inventory": {
            "personal_data_items": [{"item_id": "PD-001", "category_name": "Contact details", "evidence_ids": evidence}]
        },
        "dpdp_compliance_mapping": [{"requirement_id": "DPDP-SEC-05", "evidence_ids": evidence}],
        "risk_and_gap_register": [
            {"risk_id": "RSK-001", "finding_type": "potential_risk", "risk_description": "Smoke test risk"}
        ],
    }

    status, body = post_json("/api/v1/review-doc", package)
    check("pre-approval review document is built", status == 200 and body.get("docx_base64"), body)

    status, body = post_json("/api/v1/export", package)
    check("reports export without an approval record", status == 200, body)

    status, body = post_json(
        "/api/v1/export", {**package, "approval_record": {"decision": "approved", "reviewer_id": "smoke_test"}}
    )
    check("reports export with an approval record", status == 200 and len(body.get("files", [])) == 5, body)

    status, body = post_json(f"/api/v1/jobs/{job['job_id']}/error", {"error_message": "smoke test"})
    check("workflow errors are recorded", status == 200, body)

    print(f"\n{'ALL CHECKS PASSED' if not failures else str(len(failures)) + ' CHECK(S) FAILED'}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
