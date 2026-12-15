"""Repeat the I20 local demo gate with the reviewed sibling OpsLedger checkout."""

from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
OPSLEDGER = ROOT.parent / "opsledger"
FRONTEND = OPSLEDGER / "frontend"
REVIEWED_REVISION = "f379d878326d6a62673452c7cdc7d68690f30d2a"
WIDTHS = [390, 768, 1440, 1920]
SCENARIOS = (
    "backend.integration.test_o04.WorkflowGate.test_postgresql_worker_and_receiver_journey",
    "backend.integration.test_o04.WorkflowGate.test_playwright_browser_reload_and_tenant_denial",
    "backend.integration.test_o09.ReportsGate.test_live_report_denominators_windows_and_runtime_authorization",
    "backend.integration.test_o09.ReportsGate.test_open_attempt_lease_and_finalized_outcomes_are_distinct",
    "backend.integration.test_o09.ReportsGate.test_playwright_each_width_completes_the_four_journeys",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_twenty_cold_submissions_commit_one_request_job_event_and_receipt",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_twenty_cold_receiver_deliveries_commit_one_effect_and_distinct_events_serialize",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_runtime_role_isolates_api_and_sql_even_for_known_foreign_ids",
)
AUDIT_PROOF = "persisted submission, approval, retry and acknowledgment"
ACCESSIBILITY_PROOF = "WCAG 2 A/AA and 2.1 AA axe rule tags"


class VerificationError(Exception):
    pass


def run(label, command, *, cwd=OPSLEDGER, timeout=30, scratch=None):
    env = {**os.environ, "OPSLEDGER_CAPTURE_BROWSER": "0"}
    if scratch:
        env.update(TEMP=scratch, TMP=scratch, TMPDIR=scratch)
    try:
        result = subprocess.run(
            command, cwd=cwd, capture_output=True, encoding="utf-8", errors="replace",
            stdin=subprocess.DEVNULL, timeout=timeout, env=env,
        )
    except (OSError, subprocess.TimeoutExpired):
        raise VerificationError(f"{label} could not finish within its local runtime prerequisites.") from None
    if result.returncode != 0:
        reason = f"exit code {result.returncode}"
        if label == "Restricted PostgreSQL probes":
            probe_code = re.search(r"^(?:DB|CONFIG|TOOL)_[A-Z_]+:", result.stderr, re.MULTILINE)
            if probe_code:
                reason = probe_code[0].removesuffix(":")
        if label == "OpsLedger synthetic workflow suite":
            failed = [test.rsplit(".", 1)[1] for test in SCENARIOS if re.search(
                rf"^(?:FAIL|ERROR): {re.escape(test.rsplit('.', 1)[1])} \({re.escape(test)}\)$",
                result.stderr, re.MULTILINE,
            )]
            if failed:
                reason = ", ".join(failed)
        raise VerificationError(f"{label} failed ({reason}).")
    return result


def verify_source():
    git = ["git", "--no-optional-locks", "-c", f"safe.directory={OPSLEDGER.as_posix()}"]
    revision = run("OpsLedger revision check", [*git, "rev-parse", "HEAD"]).stdout.strip()
    changes = run("OpsLedger source check", [*git, "status", "--porcelain", "--untracked-files=all"]).stdout
    if revision != REVIEWED_REVISION or changes.strip():
        raise VerificationError("Use the reviewed OpsLedger revision with a clean worktree.")
    return revision


def asset_hashes(directory):
    hashes = {path.relative_to(directory).as_posix(): sha256(path.read_bytes()).hexdigest()
              for path in sorted(directory.rglob("*")) if path.is_file()}
    if "index.html" not in hashes or not any(name.endswith(".js") for name in hashes) or not any(
        name.endswith(".css") for name in hashes
    ):
        raise VerificationError("The frontend build must contain HTML, JavaScript and CSS.")
    return hashes


def verify_frontend():
    run("OpsLedger TypeScript check",
        ["node", "node_modules/typescript/bin/tsc", "--noEmit"], cwd=FRONTEND)
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="i20-frontend-", dir=cache) as directory:
        run("OpsLedger Vite build",
            ["node", "node_modules/vite/bin/vite.js", "build", "--configLoader", "native",
             "--outDir", directory], cwd=FRONTEND, timeout=90)
        expected = asset_hashes(Path(directory))
    if expected != asset_hashes(FRONTEND / "dist"):
        raise VerificationError("The existing OpsLedger integration build differs from the fresh build.")
    return expected


def verify_workflow(python, scratch):
    probes = run("Restricted PostgreSQL probes", [python, "-B", "-m", "scripts.project", "db-check"])
    database_version = re.fullmatch(
        r"DATABASE_URL: PostgreSQL (17\.\d+), opsledger_dev, read-only probe, restricted login\.\n"
        r"MIGRATION_DATABASE_URL: PostgreSQL \1, opsledger_dev, read-only probe, restricted login\.",
        probes.stdout.strip(),
    )
    if not database_version:
        raise VerificationError("Both configured roles must pass their native PostgreSQL 17 probes.")

    result = run("OpsLedger synthetic workflow suite",
                 [python, "-B", "-m", "unittest", *SCENARIOS, "-v"], timeout=300, scratch=scratch)
    passed = re.findall(r"^\w+ \((backend\.integration\.[\w.]+)\) \.\.\. ok$", result.stderr, re.MULTILINE)
    timing = re.search(rf"^Ran {len(SCENARIOS)} tests in ([0-9.]+)s\n\s*OK$", result.stderr, re.MULTILINE)
    browser_record = re.findall(r"^O09_BROWSER=(.+)$", result.stdout, re.MULTILINE)
    if set(passed) != set(SCENARIOS) or len(passed) != len(SCENARIOS) or not timing or len(browser_record) != 1:
        raise VerificationError("The suite did not report all expected passes and browser evidence.")
    try:
        browser = json.loads(browser_record[0])
        version = browser["browser"]
        if (browser["widths"] != WIDTHS or browser["audit"] != AUDIT_PROOF
                or browser["accessibility"] != ACCESSIBILITY_PROOF
                or not re.fullmatch(r"\d+(?:\.\d+){3}", version)):
            raise ValueError
    except (TypeError, ValueError, KeyError):
        raise VerificationError("The browser receipt did not match the reviewed audit journey.") from None
    return database_version[1], version, float(timing[1])


def main():
    revision = verify_source()
    python = str(OPSLEDGER / ".venv" / "Scripts" / "python.exe")
    node_version = run("Node version check", ["node", "--version"]).stdout.strip()
    python_version = run("Python version check", [python, "--version"]).stdout.strip()
    if not re.fullmatch(r"v24\.\d+\.\d+", node_version) or not re.fullmatch(r"Python 3\.12\.\d+", python_version):
        raise VerificationError("Use Node 24 and the OpsLedger Python 3.12 environment.")
    expected = verify_frontend()
    with TemporaryDirectory(prefix="i20-workflow-", dir=ROOT / ".cache") as scratch:
        database, browser, duration = verify_workflow(python, scratch)
    if revision != verify_source() or expected != asset_hashes(FRONTEND / "dist"):
        raise VerificationError("The OpsLedger source or integration build changed during the run.")
    print(json.dumps({
        "scope": "local synthetic verification",
        "verifiedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "revision": revision,
        "node": node_version,
        "python": python_version,
        "postgresql": database,
        "browserVersion": browser,
        "browserWidths": WIDTHS,
        "frontendSha256": expected,
        "testsPassed": len(SCENARIOS),
        "passedScenarios": SCENARIOS,
        "suiteSeconds": duration,
        "browserAudit": AUDIT_PROOF,
        "browserAccessibility": ACCESSIBILITY_PROOF,
    }, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (VerificationError, OSError) as error:
        message = str(error) if isinstance(error, VerificationError) else "A local verification file could not be accessed."
        sys.exit(message)
