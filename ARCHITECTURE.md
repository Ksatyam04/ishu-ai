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

The project views combine the reviewed catalog, pinned case studies, the public GitHub snapshot and the deployment registry. Case-study links point to the reviewed code, tests and architecture at the same commit. The Source view labels catalog files and public test reports with the separate snapshot revision. The build checks the deployment registry against a versioned smoke receipt that stays outside the Pages bundle. The browser resolves explicit launch links from online registry entries and checks the exact approved URL for each catalog identity. The comparison picker and conversational navigation both use the same validated project IDs and preserve their order in the rendered view. Native buttons, select controls and expandable architecture sections work without voice. [Project evidence journeys](docs/PROJECT_EVIDENCE.md)

The diagnostic evaluator calls the public interpreter and scores BM25 retrieval over the four flagship projects indexed by that interpreter. Recall uses passage IDs before results are collapsed by project. The architecture answer performs a separate ranking within the selected project. Navigation scoring checks the full validated interpreter action, including project destinations and the ordered canonical IDs returned alongside comparison actions. Explicitly named comparisons follow mention order across flagship and earlier projects. A contextual comparison with one named project starts with the current project when it is distinct.

The browser and the exposed conversation evaluator share the scene router and in-memory state in `site/state.mjs`. The router maps profile and comparison results to scenes, validates actions and advances project focus. Back restores the previous scene together with its project and profile context. The evaluator checks this state and the checked-in synthetic answers against the approved public inputs. Browser verification also exercises the rendered scenes and controls. Development failure reports are local test artifacts.

The evaluator and its development fixtures live outside the Pages build. The holdout requires human approval for the exact dataset and evaluator fingerprint. It checks for a prior attempt or report before opening the private inputs and rejects invalid case fields before reserving an attempt. The runner rejects normalized overlaps with bundled development and scorer fixtures, shared regression inputs including browser catalog searches, direct prompt literals from browser and interpreter checks, generated profile score questions and example command attributes in `site/index.html`. It removes Unicode format controls and default-ignorable code points, applies Unicode compatibility normalization and extracts letters and numbers with their attached marks. It then normalizes technical terms and maps whole project aliases and display names to a common form. Spaces inside names and aliases are optional for screening, including in the display-name form that spells `&` as `and`. The runner verifies the local mission pack's two exposed conversation files against their manifest digests and checks every turn against the holdout prompts. The fingerprint binds the repository and pack inputs along with the Node, V8, ICU and Unicode versions, platform and CPU architecture. Case-level errors stay in the local report. The command prints aggregate metrics.

The private CLI reads the workspace's scoped Autopilot state and task ledgers, matches successful check records against coordinator receipt digests, and selects operational metadata from one registered Windows task. JSON and offline HTML share the same filtered summary. The public builder checks the source and output directories, validates the allowlisted files and writes their validated bytes to `dist/`. Pages uploads that directory. The native PostgreSQL service is reserved for future private persistence under separately scoped roles.

## Public refresh and review

`npm run sync` discovers public repositories owned by the configured GitHub account. It requests pages in name order, follows GitHub's next-page signal, and uses the unfiltered page length for full responses without a Link header. The collector deduplicates by GitHub repository ID and aborts if an ID or name changes across pages. `.cache/inventory.json` records the page chain, counts and every accepted public-owner identity's disposition. `.cache/review.json` lists pending source, empty and fork records for the operator.

Flagship evidence requires membership in `approval.json` under `approved`. To approve an earlier source listing, review ownership, source, and rights, then record the repository name in `earlier` and pin its GitHub identity in `repositoryIds`. A pinned name/ID mismatch is withheld for reconciliation. Archived projects can be listed and reviewed. A fork also needs a nonempty reviewed rationale under its GitHub ID in `forks`. A pending non-fork can appear as a public repository link with its status. Empty records appear with an empty-repository label. A successful refresh can apply source approval on cached inventory and add a commit-pinned link under **Earlier projects**. A demo requires its own reviewed catalog and deployment entry. The profile repository is tracked as metadata, and ISHU has one project entry.

On December 8, 2026, the live public owner endpoint returned ten unique identities on one terminal page. The names matched the internal audit, and the names and IDs matched the verified mission pack. Four are flagship sources, three are reviewed earlier sources with separate synthetic demos, one is ISHU, one is profile metadata, and one is excluded. The public snapshot contains eight application identities. The public endpoint measures public ownership coverage.

The synchronizer reuses ETags and persists bounded metadata, including pagination state, Git revisions, allowed test status, source path presence and README hashes. Evidence requests use anonymous access so a repository made private after discovery cannot be read with operator credentials. The audit receipt, review queue and cache stay outside the Pages artifact. A failed page, page budget exhaustion or incomplete source tree returns a nonzero exit before replacing the last successful snapshot. The protected Pages refresh step restores its last-valid snapshot first. On a push it can still build from that snapshot after an outage. Scheduled and manually dispatched runs stop on refresh failure.

The synchronizer, builder and browser share the owner exclusion rule for stable repository IDs and reserved names. The synchronizer records only inventory metadata for an owner-excluded repository and skips requests for its source. The builder rejects excluded identities before writing any public files. It also rejects nonpublic collection entries, earlier reviews without a matching public identity and evidence for unknown flagship IDs. Older snapshots without a collection can still use the built-in catalog identities. The browser applies the exclusion rule to repository links from the snapshot, including entries that carry a reviewed commit.

Run `node --test tests/public-refresh.test.mjs` for synthetic multi-page discovery, identity reconciliation, outage recovery and source promotion. Set `ISHU_WORKFLOW_BASH` to the installed Bash executable to exercise the protected refresh block locally. `npm run accept:public` verifies pending and reviewed source links and existing demo controls in desktop and mobile browsers.

### Source and presentation rights

A **Reviewed source** label identifies a commit-pinned repository link approved for listing. The reviewed catalog supplies implementation evidence. The deployment registry and its matching smoke receipt control launch availability. Redistribution or deployment requires documented provenance and permissions for the exact source revision and each included asset.

The owner scope excludes Globerra from source review and presentation. Its source and asset rights remain unverified, and ISHU omits its listing and launch controls. The local tests exercise the exclusion and listing behavior with synthetic records.
