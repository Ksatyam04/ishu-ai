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

The evaluator calls the same interpreter and catalog-wide BM25 retrieval used to resolve portfolio questions. Recall uses passage IDs before results are collapsed by project. The architecture answer performs a separate ranking within the selected project. The evaluator and its development fixtures live outside the Pages build. The independent holdout requires human approval for the exact dataset and evaluator fingerprint, then reserves the dataset before scoring.

Private modules live separately. Deployment enumerates allowed files from `site/`; internal Autopilot data stays on the machine. The native PostgreSQL service is reserved for future private persistence under separately scoped roles.
