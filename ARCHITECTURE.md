# Architecture

```mermaid
flowchart LR
    GitHub[Approved public repositories] --> Sync[Public GitHub ingestion and ETag cache]
    Sync --> Snapshot[Validated static knowledge snapshot]
    Snapshot --> Pages[GitHub Pages artifact]
    Pages --> Public[Public ISHU]
    Public --> Rank[BM25 and session context]
    Rank --> Actions[Validated presentation actions]
    Local[Local Autopilot records] --> Companion[Private loopback companion]
```

The public app uses a small static module graph and a reviewed catalog. BM25 ranks actual project terms and architecture passages. Templates and deterministic actions operate only on validated project identifiers. Browser voice is a separate adapter. Pages has no runtime credentials.

The evaluator calls the public interpreter and catalog-wide BM25 retrieval. Recall uses passage IDs before results are collapsed by project. The architecture answer performs a separate ranking within the selected project. Navigation scoring covers the interpreter action type and project ID. The browser also handles scene-specific commands and maps profile and compare results to dedicated scenes. Browser verification exercises those actions and history separately.

The evaluator and its development fixtures live outside the Pages build. The holdout requires human approval for the exact dataset and evaluator fingerprint. It checks for a prior attempt or report before opening the private inputs. The holdout runner loads both bundled development datasets and the scorer fixtures itself, then rejects normalized overlaps before reserving an attempt. Case-level errors stay in the local report. The command prints aggregate metrics.

Private modules live separately. Deployment enumerates allowed files from `site/`; internal Autopilot data stays on the machine. The native PostgreSQL service is reserved for future private persistence under separately scoped roles.
