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
    "backend.integration.test_o06.RecoveryGate.test_concurrent_approve_reject_cancel_have_single_winner",
    "backend.integration.test_o06.RecoveryGate.test_reclaim_before_send_and_fence_late_completion_after_send",
    "backend.integration.test_o06.RecoveryGate.test_receiver_commit_before_real_timeout_recovers_one_effect",
    "backend.integration.test_o07.QueueAndHistoryGate.test_destination_and_workflow_edits_preserve_pending_request_and_delivery",
    "backend.integration.test_o09.ReportsGate.test_live_report_denominators_windows_and_runtime_authorization",
    "backend.integration.test_o09.ReportsGate.test_open_attempt_lease_and_finalized_outcomes_are_distinct",
    "backend.integration.test_o09.ReportsGate.test_playwright_each_width_completes_the_four_journeys",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_twenty_cold_submissions_commit_one_request_job_event_and_receipt",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_twenty_cold_receiver_deliveries_commit_one_effect_and_distinct_events_serialize",
    "backend.integration.test_o10.SecurityAndConcurrencyGate.test_runtime_role_isolates_api_and_sql_even_for_known_foreign_ids",
)
AUDIT_PROOF = "persisted submission, approval, retry and acknowledgment"
ACCESSIBILITY_PROOF = "WCAG 2 A/AA and 2.1 AA axe rule tags"
BROWSER_FAILURE_STAGE = re.compile(
    r"^AssertionError: 1 != 0 : O09 browser: "
    r"(startup|(?:390|768|1440|1920) (?:open sessions|submit|approve|recover|dismiss retry|confirm retry|"
    r"reload recovery|import|reports|validate the persisted audit trail))(?= |$)",
    re.MULTILINE,
)
ENTRY_ROUTES = ("/", "/workspaces/00000000-0000-4000-8000-000000000001/requests/00000000-0000-4000-8000-000000000002")
MISSING_ASSET_ROUTE = "/assets/ishu-i20-missing-asset.js"
ASSET_MEDIA_TYPES = {
    ".css": {"text/css"},
    ".js": {"text/javascript", "application/javascript"},
}
HTTP_ASSET_PROBE = """
from hashlib import sha256
from http.client import HTTPConnection
import json
import sys
from urllib.parse import quote

from backend.app.main import app
from backend.app.native import HOST
from backend.integration.test_o04 import http_server

result = {"digests": {}, "mediaTypes": {}}
missing_asset, *routes = sys.argv[1:]
# These routes only serve files. The existing harness supplies an ephemeral loopback listener.
with http_server(app, None) as port:
    connection = HTTPConnection(HOST, port, timeout=6)
    try:
        for route in routes:
            connection.request("GET", quote(route))
            with connection.getresponse() as response:
                if response.status != 200:
                    sys.exit(1)
                result["digests"][route] = sha256(response.read()).hexdigest()
                result["mediaTypes"][route] = response.headers.get_content_type()
        connection.request("GET", quote(missing_asset))
        with connection.getresponse() as response:
            result["missingAssetStatus"] = response.status
    finally:
        connection.close()
print(json.dumps(result))
"""


class VerificationError(Exception):
    pass


def passed_scenarios(stderr):
    return re.findall(r"^\w+ \((backend\.integration\.[\w.]+)\) \.\.\. ok$", stderr, re.MULTILINE)


def run(label, command, *, cwd=OPSLEDGER, timeout=120, scratch=None):
    env = {**os.environ, "OPSLEDGER_CAPTURE_BROWSER": "0", "OPSLEDGER_O06_EVIDENCE": "1"}
    if scratch:
        env.update(TEMP=scratch, TMP=scratch, TMPDIR=scratch)
    try:
        result = subprocess.run(
            command, cwd=cwd, capture_output=True, encoding="utf-8", errors="replace",
            stdin=subprocess.DEVNULL, timeout=timeout, env=env,
        )
    except subprocess.TimeoutExpired as error:
        message = f"{label} exceeded its {timeout}-second time limit."
        if label == "OpsLedger synthetic workflow suite":
            passed = set(passed_scenarios((error.stderr or b"").decode("utf-8", errors="replace")))
            completed = [name.rsplit(".", 1)[1] for name in SCENARIOS if name in passed]
            if completed:
                message += " Passed before timeout: " + ", ".join(completed) + "."
        raise VerificationError(message) from None
    except OSError:
        raise VerificationError(f"{label} could not start with the configured local runtime.") from None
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
            stage = BROWSER_FAILURE_STAGE.search(result.stderr)
            if stage:
                reason += f" at browser stage {stage[1]}"
        raise VerificationError(f"{label} failed ({reason}).")
    return result


def verify_source():
    git = ["git", "--no-optional-locks", "-c", f"safe.directory={OPSLEDGER.as_posix()}"]
    revision = run("OpsLedger revision check", [*git, "rev-parse", "HEAD"]).stdout.strip()
    changes = run("OpsLedger source check", [*git, "status", "--porcelain", "--untracked-files=normal"]).stdout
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
        ["node", "node_modules/typescript/bin/tsc", "--noEmit"], cwd=FRONTEND, timeout=180)
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="i20-frontend-", dir=cache) as directory:
        run("OpsLedger Vite build",
            ["node", "node_modules/vite/bin/vite.js", "build", "--configLoader", "native",
             "--outDir", directory], cwd=FRONTEND, timeout=180)
        expected = asset_hashes(Path(directory))
    if expected != asset_hashes(FRONTEND / "dist"):
        raise VerificationError("The existing OpsLedger integration build differs from the fresh build.")
    return expected


def verify_served_frontend(python, expected, scratch):
    served = {route: expected["index.html"] for route in ENTRY_ROUTES}
    served.update({f"/{name}": digest for name, digest in expected.items() if name != "index.html"})
    if MISSING_ASSET_ROUTE in served:
        raise VerificationError("The missing-asset fixture conflicts with a bundled file.")
    result = run("OpsLedger HTTP asset probe",
                 [python, "-B", "-c", HTTP_ASSET_PROBE, MISSING_ASSET_ROUTE, *served],
                 timeout=180, scratch=scratch)
    try:
        actual = json.loads(result.stdout)
    except ValueError:
        raise VerificationError("The OpsLedger HTTP asset probe did not return its receipt.") from None
    if not isinstance(actual, dict) or actual.get("digests") != served:
        raise VerificationError("The assets served by OpsLedger differ from the fresh build.")
    media_types = actual.get("mediaTypes")
    if not isinstance(media_types, dict) or media_types.keys() != served.keys():
        raise VerificationError("The OpsLedger HTTP asset probe did not report all media types.")
    for route, media_type in media_types.items():
        allowed = {"text/html"} if route in ENTRY_ROUTES else ASSET_MEDIA_TYPES.get(Path(route).suffix)
        if not isinstance(media_type, str) or (allowed and media_type not in allowed):
            raise VerificationError("OpsLedger returned an unexpected frontend media type.")
    if actual.get("missingAssetStatus") != 404:
        raise VerificationError("OpsLedger did not return HTTP 404 for a missing frontend asset.")
    return media_types, actual["missingAssetStatus"]


def verify_recovery_evidence(stdout):
    try:
        records = [json.loads(line) for line in re.findall(r"^O06_EVIDENCE=(.*)$", stdout, re.MULTILINE)]
        by_scenario = {record["scenario"]: record for record in records}
        if len(records) != 4 or by_scenario.keys() != {
            "commit_then_timeout", "decision_race", "lease_before_send", "lease_after_send",
        }:
            raise ValueError

        timeout = by_scenario["commit_then_timeout"]
        replay = {key: timeout[key] for key in ("attempts", "receipts", "adjustments", "units", "terminal")}
        if replay != {"attempts": ["timeout", 200], "receipts": 1, "adjustments": 1, "units": 23,
                      "terminal": "succeeded"}:
            raise ValueError

        race = by_scenario["decision_race"]
        decision = {key: race[key] for key in ("winner", "statuses", "terminal", "receipts", "adjustments")}
        winner = decision["winner"]
        states = {"approve": "queued", "reject": "rejected", "cancel": "cancelled"}
        expected_statuses = dict.fromkeys(states, 409)
        expected_statuses[winner] = 200
        if decision != {"winner": winner, "statuses": expected_statuses, "terminal": states[winner],
                        "receipts": 0, "adjustments": 0}:
            raise ValueError

        lease_recovery = {}
        # These two scenarios share a stock row. Each event adds three units to the original balance of 20.
        for scenario, receipt_key, stock in (
            ("lease_before_send", "beforeSend", 23),
            ("lease_after_send", "afterSend", 26),
        ):
            record = by_scenario[scenario]
            observation = {key: record[key] for key in ("outcomes", "receipts", "adjustments", "units", "terminal")}
            if observation != {"outcomes": ["lease_expired", "succeeded"], "receipts": 1, "adjustments": 1,
                               "units": stock, "terminal": "succeeded"}:
                raise ValueError
            lease_recovery[receipt_key] = observation
    except (TypeError, ValueError, KeyError):
        raise VerificationError("The recovery receipt did not match the reviewed PostgreSQL outcomes.") from None
    for observation in (replay, decision, *lease_recovery.values()):
        observation["requestStatus"] = observation.pop("terminal")
    return {"commitThenTimeout": replay, "decisionRace": decision, "leaseReplacement": lease_recovery}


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
                 [python, "-B", "-m", "unittest", *SCENARIOS, "-v"], timeout=480, scratch=scratch)
    passed = passed_scenarios(result.stderr)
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
    return database_version[1], version, float(timing[1]), verify_recovery_evidence(result.stdout)


def main():
    revision = verify_source()
    python = str(OPSLEDGER / ".venv" / "Scripts" / "python.exe")
    node_version = run("Node version check", ["node", "--version"]).stdout.strip()
    python_version = run("Python version check", [python, "--version"]).stdout.strip()
    if not re.fullmatch(r"v24\.\d+\.\d+", node_version) or not re.fullmatch(r"Python 3\.12\.\d+", python_version):
        raise VerificationError("Use Node 24 and the OpsLedger Python 3.12 environment.")
    expected = verify_frontend()
    with TemporaryDirectory(prefix="i20-workflow-", dir=ROOT / ".cache") as scratch:
        media_types, missing_asset_status = verify_served_frontend(python, expected, scratch)
        database, browser, duration, recovery = verify_workflow(python, scratch)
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
        "frontendHttpStatus": 200,
        "frontendEntryRoutes": ENTRY_ROUTES,
        "frontendMediaTypes": media_types,
        "missingFrontendAssetHttpStatus": missing_asset_status,
        "testsPassed": len(SCENARIOS),
        "passedScenarios": SCENARIOS,
        "suiteSeconds": duration,
        "recovery": recovery,
        "browserAudit": AUDIT_PROOF,
        "browserAccessibility": ACCESSIBILITY_PROOF,
    }, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (VerificationError, OSError) as error:
        message = str(error) if isinstance(error, VerificationError) else "A local verification file could not be accessed."
        sys.exit(message)
