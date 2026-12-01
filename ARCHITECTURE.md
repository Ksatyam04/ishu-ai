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

Private modules live separately. Deployment enumerates allowed files from `site/`; internal Autopilot data stays on the machine. The native PostgreSQL service is reserved for future private persistence under separately scoped roles.
