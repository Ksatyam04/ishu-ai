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

## Provider limits

GitHub documents Pages availability for public repositories on GitHub Free, a 1 GB published-site maximum, a soft 100 GB/month bandwidth limit and a 10-minute deployment timeout. A soft limit of 10 builds per hour exempts custom Actions publishing workflows. Requests can be rate-limited. Pages serves the portfolio and synthetic browser demos. Flask, PostgreSQL, long-running workers and model serving require their own hosting decisions. This review checked the published limits on December 8, 2026. It did not measure account quota or entitlements for any future hosting. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
