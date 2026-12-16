# Public deployment

ISHU and the three earlier-project demos use GitHub Pages. Pages delivers static HTML, CSS and JavaScript. The browser runs ISHU's retrieval and the limited demo workflows. The four flagship repositories have public source links. Their full application deployments remain unverified and have no launch URLs.

## Registry review

Run `npm run verify:registry` with Node 24 and installed Edge. The runner looks up successful public Pages deployment records and compares selected published HTML and JavaScript files against the public source at each deployment revision. It requires HTTP 200 over HTTPS at each exact launch URL, without redirects. Fresh desktop and mobile browser contexts then exercise each app's own workflow and a boundary case. The command emits a receipt only when every check passes. Use `npm run verify:registry -- --pinned` to repeat the browser and byte checks against previously observed deployment records when the GitHub API rate limit prevents discovery.

Use [the smoke receipt](deployment-smoke.json) to review the exact URL, Pages deployment ID, revision, tested file digests and observed outcomes. Review any candidate URL, its synthetic data scope, and its hosting terms before updating [the launch registry](../site/knowledge/live-project-registry.json). Keep the prior receipt in history and preserve the prior verified URL in `previousVerifiedUrl`. Both original-design links require their own exact URL and smoke result. The build validates the registry against the receipt before copying public files. The supervisor owns publication and approval of new launches.

The registry records three availability states.

| State | Meaning |
| --- | --- |
| Online | The exact public URL passed the reviewed workflow. Availability was observed at the receipt time. |
| Offline | A recorded reachability failure at the reviewed URL. The link is withheld and the previous verified URL remains available for review. |
| Unverified | No reviewed public application URL. Source and available project evidence remain visible. |

A fresh navigation to these Pages targets requires a connection. That observation describes visitor offline behavior. Use the registry state to record an outage at the public host. Before restoring an offline launch, repeat the exact URL and workflow checks.

## December 8 registry decision

Retain the six existing launch targets. The previous verified app URLs equal the current URLs. The receipt records the observed Pages revision for each app. The recorded result covers 12 browser journeys across 1440×900 and 390×844 and six fresh offline navigation probes.

| Target | What passed |
| --- | --- |
| ISHU | Opened the project collection, followed BookWise and opened its demo with explicit activation. CommerceIQ had no launch. An unsupported URL did not open a tab. |
| BookWise demo | Found a title, saved it across reload, handled an empty search and reached title-specific recommendations. |
| BookWise original design | Opened the original recommendation form and reached the synthetic recommendations for Maps at Low Tide. |
| BillSense calculator | Compared 125 and 200 kWh (₹627.58 and ₹1,098.50), imported a synthetic bill for 125 kWh and rejected 5,001 kWh. |
| BillSense original dashboard | Calculated the same 125 kWh total and rejected 5,001 kWh. |
| Inventory register | Received and issued stock, rejected an overdraw, then reloaded to find eight units, reorder status and the two accepted movements. |

This is an automated recheck of previously published targets. The receipt covers the scoped visitor workflows and selected served bytes. The supervisor retains review and publication authority for the local change and future releases.

## BookWise release recheck

On December 8 at 18:00 UTC, the exact BookWise Pages URLs for the reading index and the authored design preview returned HTTP 200 without redirects. Ten served files matched the public export at `3fe9187031637c49babff8bae2c36254059f192f`. Deployment `8358558098` comes from the prior provider receipt. The focused recheck used that pin because the anonymous GitHub API was rate-limited. [Published reading index](https://ksatyam04.github.io/Book-wise-Book-recommender-system-/) · [Public export at the verified revision](https://github.com/Ksatyam04/Book-wise-Book-recommender-system-/tree/3fe9187031637c49babff8bae2c36254059f192f/docs) · [Smoke receipt](deployment-smoke.json)

At 1440×900 and 390×844 in Edge, title and author searches narrowed the index, clearing an empty search restored all eight books, and Maps at Low Tide led to The Weather Room with four shared fictional readers. Saving and removing that recommendation each survived a reload. The original design preview still reached the synthetic results from its own form. The reading list uses browser local storage for the site's origin. Pages serves precomputed results from the fictional fixture, and the maintained Flask app calculates results locally from that fixture. The original HTML source is credited separately from the Pages release. [Ranking and export architecture at the verified revision](https://github.com/Ksatyam04/Book-wise-Book-recommender-system-/blob/3fe9187031637c49babff8bae2c36254059f192f/docs-source-architecture.md)

The local ISHU acceptance run enumerated the catalog, opened BookWise by typed name and checked the release source and original HTML links. On desktop and mobile, a follow-up request offered the BookWise link. Activating it with Enter opened the verified index and reached the recommendation for The Weather Room.

Repeat the focused public check with `npm run verify:registry -- --bookwise --pinned`. In PowerShell, set `$env:ISHU_VERIFY_BOOKWISE_LAUNCH='1'` and run `node scripts/public-acceptance.mjs` to repeat the local ISHU check through an actual BookWise launch.

## BillSense import recheck

On December 8 at 18:32 UTC, GitHub Pages deployment `8256336134` reported success. The calculator and original dashboard returned HTTP 200 without redirects. Nine served files, including the sample and the import and tariff modules, matched the public export at `5906e164a7d8179aaf4c845cab5638db0773a1b9`. The focused recheck updates only BillSense's evidence in the registry receipt. [Published calculator](https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/) · [Release source](https://github.com/Ksatyam04/BillSense-AI-Electricity-Bill-Analyser/tree/5906e164a7d8179aaf4c845cab5638db0773a1b9/docs) · [Smoke receipt](deployment-smoke.json)

Edge at 1440×900 and 390×844 imported the downloaded 187 kWh TXT sample for ₹1,149.04 and a new 215 kWh CSV for ₹1,403.41 across six charge rows. It rejected 5,001 kWh and a synthetic PDF, cleared the import result and restored it on valid retry. The independent 125 and 200 kWh comparison stayed at ₹627.58 and ₹1,098.50. The original dashboard also calculated ₹627.58 at 125 kWh and rejected 5,001 kWh.

The Pages calculator accepts the three-line BillSense TXT template or an exact `tariff,kwh` CSV header with a single unquoted record. Both formats are synthetic UTF-8 files of 1–256 bytes, with whole usage from 0 to 5,000 kWh. The browser reads the file and calculates fictional rates in integer paise. The import produced no network requests after the sample download. The Pages calculator has no backend and supports no PDF, scans or other image bills. The original dashboard and its HTML credit remain accessible separately. [Import validator](https://github.com/Ksatyam04/BillSense-AI-Electricity-Bill-Analyser/blob/5906e164a7d8179aaf4c845cab5638db0773a1b9/docs/import.mjs) · [Tariff calculation](https://github.com/Ksatyam04/BillSense-AI-Electricity-Bill-Analyser/blob/5906e164a7d8179aaf4c845cab5638db0773a1b9/docs/tariff.mjs)

The local ISHU build showed BillSense in All projects with its release and original HTML links. The typed follow-up explained the formats and limits. At 1440×900 and 390×844, requesting the demo waited for activation. Pressing Enter on the link opened the verified calculator, where the 215 kWh CSV again itemized to ₹1,403.41.

Repeat the deployed workflow with `npm run verify:registry -- --billsense`. Set `$env:ISHU_VERIFY_BILLSENSE_LAUNCH='1'` in PowerShell and run `npm run accept:public` to check the local ISHU catalog and follow-up through an actual launch and CSV import.

## Inventory persistence recheck

On December 8 at 19:00 UTC, the focused public check confirmed GitHub Pages deployment `8287671045` succeeded. The exact stock-register URL returned HTTP 200 without redirects. Its HTML, CSS and two JavaScript modules matched the public export at `6e6fe28ce6c94e0cd9072a9da022cc017905ea14` byte for byte. [Published register](https://ksatyam04.github.io/Office-and-Inventory-managenent-system/) · [Public export](https://github.com/Ksatyam04/Office-and-Inventory-managenent-system/tree/6e6fe28ce6c94e0cd9072a9da022cc017905ea14/docs) · [Smoke receipt](deployment-smoke.json)

Edge at 1440×900 and 390×844 started with 18 Archive boxes and no movements in fresh browser contexts. Receiving 5 raised the balance to 23. Issuing 15 took it to 8, and an attempt to issue 9 was rejected without an extra journal entry. After reload, the register showed 8 on hand, **Reorder**, and both journal entries with their original quantities and before-and-after balances. The movement submissions made no network requests.

The static register replays a versioned `localStorage` journal against fictional opening stock and uses Web Locks to serialize saves within the same site and browser profile. Saving requires browser storage and Web Locks. A fresh profile starts from the fixture, and clearing site storage removes saved movements. The Pages demo has no shared MySQL database. The original Tkinter/MySQL desktop application has its own storage. [Browser storage and locking](https://github.com/Ksatyam04/Office-and-Inventory-managenent-system/blob/6e6fe28ce6c94e0cd9072a9da022cc017905ea14/docs/desk.mjs) · [Movement validation and journal replay](https://github.com/Ksatyam04/Office-and-Inventory-managenent-system/blob/6e6fe28ce6c94e0cd9072a9da022cc017905ea14/docs/inventory.mjs)

The local ISHU build resolved a typed request to the inventory project and kept that context for questions about reloads and other devices. The revision-pinned GitHub link returned HTTP 200. On desktop and mobile, asking to open the demo offered the reviewed link and waited for Enter to open the published register. The inventory scene passed the automated accessibility and overflow checks at all five acceptance widths from 360 to 1920 pixels.

Repeat the public journey with `npm run verify:registry -- --inventory`. Set `$env:ISHU_VERIFY_INVENTORY_LAUNCH='1'` in PowerShell and run `npm run accept:public` to check the local ISHU catalog, revision-pinned source link, contextual storage answers and actual launch. The typed test prompts belong to the exposed development regressions.

## OpsLedger local demo verification

On December 11, 2026, the O11 release smoke passed all four checks. The configured `psql` client confirmed PostgreSQL 17.12 on the existing local service with separate restricted runtime and migration logins. The integration harness applied migrations in disposable schemas and ran the maintained API and receiver over loopback. A fresh frontend production build matched the served HTML, JavaScript and CSS byte for byte.

- An editor submitted a four-unit decrease from 25 units. The same key and payload returned the original request, and a changed payload with that key returned HTTP 409. Self-approval was rejected. A separate owner approved the request bound to its payload hash and workflow version. After a lost acknowledgment, the receiver replayed the stored receipt and the balance stayed at 21 with one committed adjustment.
- All three operational report tests passed. The Chrome journey ran at 390×844, 768×1024, 1440×900 and 1920×1080. An editor submitted a three-unit increase and a separate owner approved it. The worker recovered after a lost acknowledgment and a rejected delivery attempt. After reload, the request showed **Succeeded** and an acknowledgment for 23 units. SQL confirmed one adjustment and one receipt in each browser fixture. **Activity** showed submission, approval, retry and acknowledgment in reverse chronological order and linked back to the same request. Keyboard navigation, overflow checks and the scoped axe checks passed.

Repeat the local checks from the OpsLedger checkout with its existing Python 3.12 environment and PostgreSQL configuration. Put the configured PostgreSQL 17 client on PATH and use the existing frontend build. [Public OpsLedger setup](https://github.com/Ksatyam04/opsledger#run-opsledger-locally)

```powershell
.\.venv\Scripts\python.exe -B -m scripts.project db-check
.\.venv\Scripts\python.exe -B -m scripts.release_smoke
.\.venv\Scripts\python.exe -B -m unittest backend.integration.test_o09 -v
```

### I20 verification on December 12, 2026

The local OpsLedger checkout ran on Python 3.12.10, Node 24.18.0 and Edge 159.0.4402.55. The harness used the existing frontend build and fresh synthetic schemas on native PostgreSQL 17.12 at `127.0.0.1:5433`.

| Check | Observed result |
| --- | --- |
| `scripts.project db-check` | Exit 0. Both configured roles passed read-only probes. |
| `scripts.release_smoke` | Exit 0, four tests passed. The request moved from submission to approval by a separate owner. Self-approval and reuse of the submission key with a changed payload were rejected. The receiver committed the decrease from 25 to 21, then replayed its receipt after the harness dropped the first acknowledgment. SQL confirmed one adjustment, one receipt, and persisted retry and acknowledgment events. The browser reloaded a completed request and verified tenant isolation. The 1,000-row synthetic import reached review. |
| `backend.integration.test_o09` | Exit 0, three tests passed. The installed browser submitted, approved and recovered the adjustment at 390, 768, 1440 and 1920 pixels. After reload, the acknowledgment showed 23 units in every fixture. SQL confirmed one adjustment and one receipt per fixture. The Activity timeline retained submission, approval, retry and acknowledgment and linked back to the request. |

The 11:36 UTC recheck on December 12 used OpsLedger revision `f379d878326d6a62673452c7cdc7d68690f30d2a` and its existing frontend build. The read-only `db-check` passed for both configured roles. The two O04 workflow tests and three O09 tests passed in 64.554 seconds, with the API and receiver using disposable synthetic schemas. SQL confirmed one adjustment and one receipt after the simulated lost acknowledgment. Edge 159.0.4402.55 verified reload and tenant denial and followed the persisted Activity timeline across 390, 768, 1440 and 1920 pixels.

```powershell
.\.venv\Scripts\python.exe -B -m unittest backend.integration.test_o04.WorkflowGate.test_postgresql_worker_and_receiver_journey backend.integration.test_o04.WorkflowGate.test_playwright_browser_reload_and_tenant_denial backend.integration.test_o09 -q
```

A later December 12 recheck passed both PostgreSQL role probes and all five tests in the command above in 80.927 seconds. TypeScript type checking passed. A fresh Vite production build written to ISHU's ignored cache had the same three files and SHA-256 digests as the OpsLedger frontend used by the browser tests. Both services used loopback, and the tests used isolated synthetic schemas on the existing PostgreSQL 17.12 instance. The receiver used a single transaction for the receipt and the stock change. The worker retried with the same event ID after a simulated lost acknowledgment, and SQL confirmed one committed adjustment and one receipt. The Activity journey confirmed persisted submission, approval, retry and acknowledgment in Edge 159.0.4402.55 at 390, 768, 1440 and 1920 pixels.

In the local ISHU build, a named request such as **Open the OpsLedger live application** opens **Media and live** from another project. The contextual **Open the live application** also opens it from the OpsLedger overview. The panel shows the pending status, local verification summary, release report and a walkthrough of the maintained application. Both revision-pinned documents returned HTTP 200 in the earlier recheck. The browser checks the presentation, link destinations and absence of a launch control at 360, 390, 768, 1440 and 1920 pixels. Run `npm run accept:public` from ISHU to repeat the browser and build checks. Set `ISHU_VERIFY_PUBLIC_EVIDENCE=1` in the environment to open the public documents by keyboard in the desktop journey. [Published OpsLedger O11 report](https://github.com/Ksatyam04/opsledger/blob/193932286aacf1ab17bfff12ec8bda81087565b8/docs/o11-release-evidence.md) · [Local demo walkthrough](https://github.com/Ksatyam04/opsledger/blob/193932286aacf1ab17bfff12ec8bda81087565b8/docs/release-runbook.md)

The build and browser resolve Pages deployment states for the projects supported by the Pages smoke runner. The build rejects undeclared registry sections, launch fields on unverified records and candidate URLs embedded in their labels. The registry lists OpsLedger as unverified with its public source link.

The full demo needs a hosted API, worker, receiver and isolated PostgreSQL storage. A launch entry requires supervisor-approved free hosting and a verification receipt for the exact deployed HTTPS URL. Record the tested release revision, provider approval, viewport and workflow results. Submit a fresh synthetic adjustment as an editor, approve it as a separate owner, retry the delivery under the same event ID and check for one persisted receipt and stock adjustment. After reloading, follow Activity back to the request and confirm a different tenant is denied access. Keep fixture credentials, raw logs and captures outside the public receipt. Hosting approval and the HTTPS receipt are pending. [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

### I20 verification on December 15, 2026

The focused suite below passed all five tests in 127.821 seconds at OpsLedger revision `f379d878326d6a62673452c7cdc7d68690f30d2a`. Both configured roles passed the read-only `db-check` using the installed `psql` on PostgreSQL 17.12 at `127.0.0.1:5433`. The harness applied migrations in disposable synthetic schemas and served FastAPI and the cooperating receiver over loopback. On Node 24.18.0, TypeScript checking and a fresh Vite production build passed. All three fresh asset files matched the integration-test build by SHA-256.

```powershell
.\.venv\Scripts\python.exe -B -m scripts.project db-check
.\.venv\Scripts\python.exe -B -m unittest backend.integration.test_o04.WorkflowGate.test_postgresql_worker_and_receiver_journey backend.integration.test_o04.WorkflowGate.test_playwright_browser_reload_and_tenant_denial backend.integration.test_o09 -q
```

The API tests replayed an identical submission, rejected the same key with a changed payload, rejected self-approval and let a separate owner approve the exact request. A simulated lost acknowledgment occurred after the receiver committed the adjustment and stored the receipt in one transaction. The worker retried the same event and recovered the stored receipt. Edge 159.0.4402.55 verified request reload and tenant denial. At 390, 768, 1440 and 1920 pixels, the recovery journey ended at 23 units. Each fixture had one adjustment and one receipt, and Activity showed the persisted submission, approval, retry and acknowledgment and linked to the request.

In ISHU, `npm run accept:public` passed with 61 Node tests. The local Edge run opened **Media and live**, checked the revision-pinned evidence link destinations and confirmed the pending status and absence of a launch control at all five widths from 360 to 1920 pixels. The 1440 and 390 pixel captures were reviewed locally.

The later December 15 recheck passed the same five OpsLedger tests in 115.545 seconds on the same revision. Both restricted roles passed the PostgreSQL 17.12 probes. The freshly built HTML, JavaScript and CSS matched the served assets by SHA-256. The browser assertions verified the complete audit sequence and its request link across all four OpsLedger viewport sizes. The capture run also passed at all four sizes. The desktop Activity view and the mobile retry dialog were visually inspected. Captures are kept in the ignored local cache.

In the updated ISHU preview, **Is OpsLedger live?** opened **Media and live** from another project. **Open the live link** reached the same panel from the OpsLedger overview. `npm run accept:public` passed all 62 Node tests and checked the pending status, pinned links and absence of a public launch control in Edge at all five viewport widths. `scripts.project verify` also passed the exposed conversation evaluation and the static build.

The verified revision's native startup requires loopback PostgreSQL and uses a loopback receiver. A public release needs an approved hosting configuration for the API, worker, receiver and durable isolated PostgreSQL. The ISHU launch allowlist currently supports the reviewed Pages targets. Add the OpsLedger target with its provider-specific verification only after approval and a successful end-to-end run at the exact HTTPS URL. The registry still lists OpsLedger as unverified with its canonical source link.

The December 15 follow-up passed the same five OpsLedger tests in 114.961 seconds at revision `f379d878326d6a62673452c7cdc7d68690f30d2a`. Both configured roles passed the read-only PostgreSQL 17.12 probes. The editor's adjustment stayed pending until a separate owner approved it. The receiver replayed the stored receipt after the test dropped the first acknowledgment, leaving one adjustment and one receipt per fixture. Edge showed 23 units after reload and the persisted submission, approval, retry and acknowledgment at all four OpsLedger viewport widths.

ISHU now answers deployment questions from the launch registry. **Is OpsLedger deployed?** and **Open the live link** show the pending status and open **Media and live**. In local Edge acceptance, the panel offered the pinned release evidence and walkthrough without exposing a launch control at any of the five viewport widths. The desktop and mobile captures were inspected locally. All 62 Node tests, the exposed project and conversation evaluations, and the static build passed. The exact hosted HTTPS workflow receipt remains pending.

The latest recheck used the same OpsLedger revision and PostgreSQL 17.12 service. Both read-only role probes and the TypeScript check passed. A fresh Vite build matched the three served assets by SHA-256. The first focused run timed out during the 1440 px reload. A fresh run of all five tests passed in 69.315 seconds in new synthetic schemas. Edge 159.0.4402.55 verified reload and tenant denial. The recovery journey at 390, 768, 1440 and 1920 px verified 23 units, one adjustment and one receipt per fixture. Activity retained the submission, approval, retry and acknowledgment and linked back to the request. The recheck used the existing services and roles.

ISHU's local Edge run verified **Launch OpsLedger** and **Is it online?** at all five viewport widths. Both opened Media and live, displayed the pending status and linked to the evidence and walkthrough. No launch control appeared. The 1440 and 390 px captures were inspected locally. `npm run accept:public` and both supervisor project checks passed. [Latest check results](test-results.md)

The walkthrough recheck used the same OpsLedger revision and passed all five focused tests in 74.342 seconds. The installed `psql` confirmed PostgreSQL 17.12 and both restricted roles passed their read-only probes. In disposable synthetic schemas, the API rejected self-approval and a changed payload under the same idempotency key. The cooperating receiver committed a single stock adjustment and replayed its receipt after the simulated lost acknowledgment. The browser reloaded the request at 23 units, verified tenant denial and followed the persisted Activity trail. The Activity journey passed at 390, 768, 1440 and 1920 px in Edge 159.0.4402.55. TypeScript passed, and all three files in a fresh Vite production build matched the frontend used by the browser tests by SHA-256.

**Show me the OpsLedger walkthrough** and the follow-up **How do I run it locally?** open the local walkthrough and release evidence in Media and live. The local `npm run accept:public` recheck passed at all five viewport widths after allowing the browser step three minutes. It confirmed the pinned document destinations and the pending launch status. The hosted runtime still requires supervisor-approved free infrastructure and a verified HTTPS workflow receipt before OpsLedger can gain a public launch link.

### Repeatable local verification

From ISHU, run `python -B -m scripts.verify_opsledger` with Node 24, Python 3.12 and the configured PostgreSQL 17 `psql` on PATH. Use the sibling OpsLedger checkout at `f379d878326d6a62673452c7cdc7d68690f30d2a` with its existing Python environment, installed frontend dependencies and prebuilt `frontend/dist`. The browser defaults to installed Edge on Windows. The existing OpsLedger configuration supplies separate restricted roles for native PostgreSQL at `127.0.0.1:5433`. The command uses the current server and creates disposable schemas through the original OpsLedger test harness.

The verifier checks the reviewed revision and clean worktree, runs TypeScript and builds the maintained React app into ISHU’s ignored cache. It compares the fresh build with the integration bundle on disk. It then starts FastAPI on an ephemeral loopback port and requires HTTP 200 and matching SHA-256 digests for the homepage, a synthetic request path and frontend assets. The HTML, JavaScript and CSS must have browser-compatible media types. A missing asset must return HTTP 404. A stale bundle or mismatched response stops verification before fixture writes.

The PostgreSQL suite covers approval binding, competing decisions, duplicate submissions and deliveries, tenant denial at the API and SQL boundaries, and recovery after the receiver commits but the sender times out. It checks replacement of an expired worker lease both before dispatch and after the receiver commits. It also checks that changing a destination and publishing a new workflow version leaves a pending request bound to the original version, payload hash and destination settings. The installed browser verifies the persisted Activity trail and scoped axe rules at all four widths. The verifier requires all named scenarios to pass and rechecks the integration files on disk after the run. Its JSON receipt records the scenario names, suite duration, revision, entry routes, HTTP statuses, asset hashes, media types and runtime versions. The receipt also includes the winning decision and competing HTTP outcomes, the timeout and retry sequence, and the lease replacement outcomes. It records the resulting stock balance and effect counts for each recovery case. The verifier checks these values against the scenario invariants and filters fixture identifiers and raw child output from the receipt.

The December 15 run at 12:13:48 UTC matched the three frontend assets and passed all five tests with Node 24.18.0, Python 3.12.10, PostgreSQL 17.12 and Edge 159.0.4402.55 at 390, 768, 1440 and 1920 pixels. The browser showed 23 units after reload and Activity retained submission, approval, retry and acknowledgment. The database checks confirmed one adjustment and one receipt per browser fixture. A separate synthetic check confirmed that the verifier rejects a stale JavaScript bundle.

The December 15 recheck at 12:19:48 UTC passed the same five tests and matched all three frontend assets at the reviewed revision. The API rejected self-approval and conflicting reuse of a submission key. The browser checked tenant denial and returned from the persisted Activity trail to the same request. After receipt replay, SQL confirmed 23 units, one adjustment and one receipt per browser fixture.

In the local ISHU build, **How do I run OpsLedger locally?** from project comparison and **How do I run it locally?** with OpsLedger selected both opened **Media and live** in Edge at 360, 390, 768, 1440 and 1920 px. The panel showed the pending launch status and the two revision-pinned links. It offered no public launch control. The desktop and mobile captures were inspected locally. The full public acceptance check, 63 Node tests, four Python monitor tests and exposed evaluations passed.

The December 15 run at 12:39:26 UTC passed eight scenarios in 86.886 seconds on PostgreSQL 17.12. The API rejected self-approval, an approval with the wrong payload hash and a changed submission under an existing key. Twenty concurrent identical submissions committed one request, validation job, submission event and idempotency record. Twenty concurrent deliveries for one event returned the same stored receipt and committed one stock effect. Distinct adjustments to the same SKU serialized, and the receiver rejected an overdraw. The restricted runtime role denied cross-tenant access in both the API and SQL checks. Edge showed 23 units and the persisted submission, approval, retry and acknowledgment after reload at all four OpsLedger widths. The first expanded run reported failures in the reload and receiver concurrency scenarios. Both passed in a focused rerun, then all eight passed in a standalone run with fresh schemas.

The December 15 recheck at 12:45:21 UTC passed all eight scenarios in 71.859 seconds on the same PostgreSQL service and OpsLedger revision. FastAPI returned HTTP 200 for both HTML routes and the JavaScript and CSS files. The response digests matched the fresh production build byte for byte. Focused negative checks confirmed that the verifier rejects a digest mismatch and a missing asset. [Local smoke receipt](opsledger-local-smoke.json)

On December 16, both restricted roles passed the native PostgreSQL 17.12 probes. Three focused scenarios passed in 16.226 seconds at the reviewed revision. The API and worker journey verified a separate owner's approval and persisted retry and acknowledgment events. Concurrent approve, reject and cancel produced one winning decision. After the receiver committed and the sender hit a real HTTP timeout, retry recovered the stored receipt and the stock stayed at 23 units with one adjustment. A separate frontend recheck passed TypeScript and Vite, matched all three served asset hashes, verified the HTML, JavaScript and CSS media types and received HTTP 404 for a missing asset.

The December 16 run at 08:00:46 UTC passed ten scenarios in 86.943 seconds. Approval returned HTTP 200 while reject and cancel each returned HTTP 409. The winning decision queued delivery and the decision race produced zero receiver effects. In the separate timeout scenario, retry returned HTTP 200 and the request succeeded with 23 units, one stored receipt and one adjustment. Edge verified the persisted Activity events at all four OpsLedger viewport widths.

The December 16 ISHU browser check passed after the earlier-project fixture was updated to load the served snapshot before substituting its synthetic records. In Edge, **Launch OpsLedger** and **Is it online?** reported the pending status at 360, 390, 768, 1440 and 1920 px without opening a tab. **How do I run it locally?** exposed the pinned walkthrough and release evidence. Desktop and mobile captures were inspected locally.

The December 16 run at 08:10:28 UTC passed all eleven scenarios in 132.926 seconds on PostgreSQL 17.12. The new publication scenario applied exactly one adjustment under the original workflow version and destination settings after both had been changed. The persisted request retained its payload hash, and the queue recorded the delivery acknowledgment. In this run, reject won the decision race with HTTP 200. Approve and cancel each returned HTTP 409, and the race produced zero receiver effects. The timeout scenario again finished at 23 units with one receipt and one adjustment. The first expanded run failed in the four-width browser scenario. The standalone rerun passed in fresh schemas. The verifier now reports recognized browser stages on failure and omits the child diagnostic text. [Local smoke receipt](opsledger-local-smoke.json)

The ISHU recheck passed `npm run accept:public` in Edge at all five widths. The OpsLedger panel showed the pending status and both pinned documents. The 1440 and 390 px captures were inspected locally. `scripts.project test` passed 64 Node tests and four Python monitor tests, and `scripts.project verify` passed the exposed evaluations and static build.

The December 16 run at 08:21:17 UTC passed all 12 scenarios in 110.613 seconds on PostgreSQL 17.12. The two lease cases used successive adjustments on the same synthetic SKU. The replacement worker brought the balance from 20 to 23 units when the first lease expired before dispatch. In the second case the receiver committed the next adjustment before the lease expired. The expired worker could not finalize, and the replacement recovered the existing receipt at 26 units. PostgreSQL recorded one receipt and one adjustment per event, with an expired attempt followed by a successful attempt in both cases. Edge verified the persisted Activity trail at 390, 768, 1440 and 1920 px. ISHU's project tests and exposed evaluations passed. [Local smoke receipt](opsledger-local-smoke.json)

Use the local receipt for I20’s synthetic workflow evidence. The launch gate requires a separate receipt from the exact public HTTPS deployment and supervisor approval of the free hosting for its API, worker, receiver and durable isolated PostgreSQL. [Hosting requirements](HOSTING_AUTHORIZATION_REQUIRED.md#opsledger)

## Provider limits

GitHub documents Pages availability for public repositories on GitHub Free, a 1 GB published-site maximum, a soft 100 GB/month bandwidth limit and a 10-minute deployment timeout. A soft limit of 10 builds per hour exempts custom Actions publishing workflows. Requests can be rate-limited. Pages serves the portfolio and synthetic browser demos. Flask, PostgreSQL, long-running workers and model serving require their own hosting decisions. This review checked the published limits on December 8, 2026. It did not measure account quota or entitlements for any future hosting. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
