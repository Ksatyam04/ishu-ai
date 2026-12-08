# Architecture

```mermaid
flowchart LR
    GitHub[Public owner repositories] --> Sync[Public GitHub ingestion and ETag cache]
    Sync --> Review[Operator review queue]
    Sync --> Snapshot[Validated static knowledge snapshot]
    Snapshot --> Pages[GitHub Pages artifact]
    Pages --> Public[Public ISHU]
    Public --> Rank[BM25 and session context]
    Rank --> Actions[Validated presentation actions]
    Local[Local Autopilot records and Windows scheduler] --> Companion[Private CLI and offline HTML]
```

The public app uses a small static module graph and a reviewed catalog. BM25 ranks actual project terms and architecture passages. Templates and deterministic actions operate only on validated project identifiers. Browser voice is a separate adapter. Pages has no runtime credentials.

The project views combine the reviewed catalog, pinned case studies, the public GitHub snapshot and the deployment registry. Case-study links point to the reviewed code, tests and architecture at the same commit. The Source view labels catalog files and public test reports with the separate snapshot revision. Release availability comes from the registry and its exact URL checks. The comparison picker and conversational navigation both use the same validated project IDs and preserve their order in the rendered view. Native buttons, select controls and expandable architecture sections work without voice. [Project evidence journeys](docs/PROJECT_EVIDENCE.md)

The evaluator calls the public interpreter and scores BM25 retrieval over the four flagship projects indexed by that interpreter. Recall uses passage IDs before results are collapsed by project. The architecture answer performs a separate ranking within the selected project. Navigation scoring checks the full validated interpreter action, including project destinations and the ordered canonical IDs returned alongside comparison actions. Explicitly named comparisons follow mention order across flagship and earlier projects. A contextual comparison with one named project starts with the current project when it is distinct. The browser also handles scene-specific commands and maps profile and compare results to dedicated scenes. Browser verification exercises rendered destinations and history separately.

The evaluator and its development fixtures live outside the Pages build. The holdout requires human approval for the exact dataset and evaluator fingerprint. It checks for a prior attempt or report before opening the private inputs and rejects invalid case fields before reserving an attempt. The runner rejects normalized overlaps with bundled development and scorer fixtures, shared regression inputs including browser catalog searches, direct prompt literals from browser and interpreter checks, generated profile score questions and example command attributes in `site/index.html`. It removes Unicode format controls and default-ignorable code points, applies Unicode compatibility normalization and extracts letters and numbers with their attached marks. It then normalizes technical terms and maps whole project aliases and display names to a common form. Spaces inside names and aliases are optional for screening, including in the display-name form that spells `&` as `and`. The runner verifies the local mission pack's two exposed conversation files against their manifest digests and checks every turn against the holdout prompts. The fingerprint binds the repository and pack inputs along with the Node, V8, ICU and Unicode versions, platform and CPU architecture. Case-level errors stay in the local report. The command prints aggregate metrics.

The private CLI reads the workspace's scoped Autopilot state and task ledgers, matches successful check records against coordinator receipt digests, and selects operational metadata from one registered Windows task. JSON and offline HTML share the same filtered summary. The public builder checks the source and output directories, validates the allowlisted files and writes their validated bytes to `dist/`. Pages uploads that directory. The native PostgreSQL service is reserved for future private persistence under separately scoped roles.

## Public refresh and review

`npm run sync` discovers public repositories owned by the configured GitHub account. Eligible discoveries without approval enter the local review queue. The public collection carries source identity metadata. Flagship evidence requires membership in `approval.json` under `approved`. An operator reviews an earlier repository's identity and public source before adding its name under `earlier`. The next successful refresh applies that approval even when GitHub returns an unchanged inventory. **Earlier projects** and **All projects** then link to the reviewed source at the resolved commit. Interactive demos still require separately reviewed catalog and deployment entries.

The synchronizer sends cached ETags and projects historical response bodies into bounded metadata when GitHub returns HTTP 304. It saves Git revisions, allowed test status, source path presence and README hashes. The review queue and cache stay outside the Pages artifact. A failed GitHub request or an incomplete source tree returns a nonzero exit before any refresh output is replaced. The snapshot date reflects its last successful refresh.

The protected Pages refresh step first restores the cached last-valid snapshot when available. A failed refresh on a push can still proceed to the static build with that snapshot. An outage on a scheduled or manually dispatched run stops that run. The workflow updates the cached last-valid snapshot after a successful refresh.

Run `node --test tests/public-refresh.test.mjs` to exercise historical cache migration, outages, recovery and a manual `npm run sync` promotion using synthetic GitHub responses. Set `ISHU_WORKFLOW_BASH` to the installed Bash executable and run the same test command to exercise the refresh block from the protected workflow locally. `npm run accept:public` verifies the pending and reviewed source links in desktop and mobile browser viewports with a synthetic snapshot. These checks exercise local behavior and leave hosted dispatch and publication to the supervisor.
