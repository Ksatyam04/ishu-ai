# ISHU

**Intelligent System for Human Understanding** is Satyam Kumar’s interactive engineering portfolio. The public app offers local grounded retrieval, context-aware project presentations, approved GitHub evidence and optional browser voice.

[Open the published portfolio](https://ksatyam04.github.io/ishu-ai/)

```text
npm ci
npm test
npm run evaluate
npm run evaluate -- --conversations
npm run build
npm run preview
```

Open the local URL printed by the preview server. The published site is served by GitHub Pages and runs its core portfolio features in the visitor's browser. The public renderer does not need the private companion, a speech model download, or a dedicated inference server.

Settings shows **Local keyword search (BM25)**, the active public knowledge mode. The optional CPU benchmark compares it with MiniLM semantic retrieval and a SmolLM2 passage selector on exposed synthetic fixtures. Run `npm run benchmark:retrieval` after preparing the local runtime and models. [Setup, measurements and scope](docs/RETRIEVAL_BENCHMARK.md)

The exposed conversation evaluation runs 561 standalone questions and 130 multi-turn scenarios through the same routing and in-memory state as the browser. It covers approved academic and employment facts, public project navigation, and simulated speech transcripts. The command prints a summary and writes fixture failures under the ignored `test-results/` directory. [Corpus, scoring and independent holdout protocol](evaluation/README.md)

- [Product specification](SPEC.md)
- [Architecture](ARCHITECTURE.md)
- [Quality gates](ACCEPTANCE.md)
- [Security and privacy](SECURITY.md)
- [Improvement backlog](IMPROVEMENT_BACKLOG.md)
- [Interview preparation](INTERVIEW.md)
- [Evaluation and holdout review](evaluation/README.md)
- [Recorded verification](docs/test-results.md)

Run `npm run sync` to refresh public GitHub evidence and write the local inventory receipt and review queue. **All projects** includes eligible newly discovered public source listings and labels archived repositories. A fork needs explicit review before it appears. An operator can approve a commit-pinned **Reviewed source** link under **Earlier projects**. Implementation evidence and verified launches have separate approval and display rules. BookWise, BillSense and Office & Inventory also have separate synthetic demo links with their scope described in the project views. A failed discovery preserves the last successful snapshot. [Refresh and review lifecycle](ARCHITECTURE.md#public-refresh-and-review)

Owner-excluded repositories stay in the local inventory for accounting. Globerra’s source and presentation rights remain unverified under the owner’s exclusion. The public build rejects excluded identities, undeclared snapshot sections and unsupported source-listing fields. A **Reviewed source** link shows a repository approved for listing at the revision recorded by the public refresh. Redistribution and deployment require a separate review of source and asset provenance and documented permissions. [Source and presentation rights](ARCHITECTURE.md#source-and-presentation-rights)

The private Autopilot companion runs locally with Python 3.12. It summarizes scoped task status, matched coordinator receipts and Windows scheduler metadata as JSON or standalone HTML. Run `python -m scripts.project test` for the public unit tests and synthetic companion tests. `npm run build` validates and copies the reviewed static assets into `dist/`, which is the only directory the Pages workflow uploads.

Open **Projects** and choose a project to see what its public evidence supports. Flagship overviews show the release status, a design decision and trade-off, and the scope of the linked tests. **Architecture** lets you expand components and distinguish implementation evidence from design notes. Use **Compare with** or type a comparison request to see projects in order, with their technology, evidence and limitations. [Project evidence and browser verification](docs/PROJECT_EVIDENCE.md)

Ask **How do I run OpsLedger locally?**, or select OpsLedger and ask **How do I run it locally?**. **Media and live** links to the revision-pinned walkthrough and release evidence. **Launch OpsLedger** reports the registry status in the same panel. Local PostgreSQL verification covers separate-owner approval, receipt replay after a lost acknowledgment and the persisted Activity trail. After reload, the browser showed 23 units. SQL verified one adjustment and one receipt per browser fixture. The public launch is pending approved free hosting and an end-to-end receipt from its exact HTTPS deployment. [Local verification and release gate](docs/DEPLOYMENT_STATUS.md#repeatable-local-verification)

Run `python -B -m scripts.verify_opsledger` from ISHU to repeat the local demo check with the reviewed sibling checkout. FastAPI serves the React build. A PostgreSQL-backed worker sends adjustments over HTTP to a cooperating receiver, which commits the stock change and receipt together. The verifier checks the bundle over loopback and uses disposable PostgreSQL schemas to exercise approval conflicts, workflow changes during a pending request, retries after a real HTTP timeout, expired worker leases, receiver deduplication and tenant isolation. Its receipt records the decision and recovery outcomes, passing scenarios, runtime versions and served asset digests. [Prerequisites and receipt scope](docs/DEPLOYMENT_STATUS.md#repeatable-local-verification)

Type **Open BookWise** to find the authored design preview, the verified release source and the working reading index. In the index, search by title or author, open a recommendation and save it. Saves and removals persist across reloads in the same browser profile and site. Pages serves precomputed recommendations for a fictional library. [BookWise release and verification](docs/DEPLOYMENT_STATUS.md#bookwise-release-recheck)

Type **Open BillSense**, then ask **Which files can I import into it?** The project view links to the original dashboard and the verified calculator. Download and import the 187 kWh TXT sample, or try a one-row synthetic CSV. The calculator itemizes fictional charges in the browser and supports its own UTF-8 TXT and CSV formats. PDF and image bills require a separate workflow. [BillSense release and verification](docs/DEPLOYMENT_STATUS.md#billsense-import-recheck)

Type **Show Office and Inventory Management**, then ask **Do stock changes persist after I reload?** Open **Try the inventory register** in a fresh browser profile to receive 5 Archive boxes and issue 15. From the opening balance of 18, this leaves 8 on hand and two journal entries after reload. The fictional register replays a browser-local journal for that site and profile. The original Tkinter desktop application uses its own MySQL database. [Inventory release and verification](docs/DEPLOYMENT_STATUS.md#inventory-persistence-recheck)

Run `npm run verify:registry` to recheck the existing public launches. The smoke runner compares the served Pages files with their source revision and exercises the visitor workflows in Edge at desktop and mobile widths. The build requires the exact launch URLs and revision to match the recorded receipt. Offline entries retain the previous URL for operator review and hide the launch. [Deployment status and review procedure](docs/DEPLOYMENT_STATUS.md)

`npm run evaluate` runs the development regressions and scores intent accuracy, exact interpreter navigation and passage recall@5 on a synthetic development diagnostic. Named project comparisons follow the order in which the visitor mentions the projects. The latest diagnostic matched 23 of 23 intent labels and 20 of 20 navigation labels, with full recall@5 on 11 of 11 judged prompts. All three development targets were met. [Scores and observed errors](docs/QUALITY_EVALUATION_REPORT.md)

Held-out intent, navigation and recall@5 are pending an independently labeled dataset and human approval for the exact cases and frozen evaluator. Set `ISHU_EXPOSED_CORPUS_DIR` to the verified mission pack's evaluation directory before using `npm run evaluate -- --fingerprint` or `npm run evaluate -- --holdout <dataset-id>`. Use the same checkout and Node runtime for both commands. Before reserving an attempt, the runner rejects blank prompts and normalized matches to known exposed prompts. Screening includes spacing variants and ISHU's spoken project names, such as `Commerce I Q`. After scoring, it saves case-level errors in a private report. Retrieval errors include the full relevance judgment, the returned passage IDs and the misses. The command prints aggregate scores against the 90% intent, 95% navigation and 90% recall@5 targets. [Holdout protocol](evaluation/README.md)
