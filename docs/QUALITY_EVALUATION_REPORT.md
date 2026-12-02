# Quality evaluation

## Development evaluation

The original regression set matched all 36 intent labels and all 14 expected destination IDs. The synthetic development diagnostic adds exact interpreter actions and catalog passage judgments. The local run on 2026-12-02 with Node 24.18.0 reproduced three error cases and zero unexpected actions among cases labeled to abstain.

| Diagnostic metric | Observed | Target | Result |
| --- | ---: | ---: | --- |
| Intent accuracy | 19/21 (90.48%) | 90% | Met |
| Exact navigation accuracy | 16/18 (88.89%) | 95% | Missed |
| Mean passage recall@5 | 90.91% across 11 queries (10 full hits, 1 miss) | 90% | Met |

| Diagnostic case | Observed error |
| --- | --- |
| `approval-paraphrase` | The interpreter returned the EvidenceOS project overview action. The expected intent and action both called for architecture. |
| `row-paraphrase` | Retrieval returned `commerceiq/overview` and `sentinel-signals/feature-extraction` and missed the labeled `commerceiq/source-files` passage. |
| `unnamed-retrieval-project` | The interpreter returned unsupported with no action. The label expected the EvidenceOS project. |

## Independent holdout status

The independent holdout is pending a human-authored dataset and approval tied to the frozen evaluator. With the private evaluation directory absent on 2026-12-02, `node scripts/evaluate.mjs --holdout i03-missing-review-probe` returned `Independent human holdout review is missing.` and exited 1 before reserving an attempt. Held-out intent, navigation, recall@5 and case errors remain unmeasured.

The overlap check previously accepted two public example commands used by the browser check when it clicked the Projects and Earlier projects buttons. The runner now excludes the HTML command values along with the typed interpreter and browser prompts, scorer fixtures and bundled development cases. The synthetic gate test rejects both commands before reservation. It also checks exact file digests, UTF-8 input from Windows editors, a single reservation under concurrent attempts, and retry rejection from a recorded attempt or report. Its accepted synthetic fixture verified a missed navigation target and a case error saved only in the local report.

`py -3.12 scripts/project.py test` passed all 18 tests. `py -3.12 scripts/project.py verify` reproduced the development scores and validated a static artifact of 13 allowlisted files and 101,460 uncompressed bytes. The local Edge browser check passed at all four viewports, including the Projects and Earlier projects journeys. [Evaluation protocol](../evaluation/README.md)

## Workstation verification

Verification on Windows with Node 24 and installed Edge used 1440×960, 768×1024, 390×844 and 360×640 viewports. The browser runner verified no page scroll, a painted canvas, text and key navigation, contextual architecture, project comparison, a missing live deployment, a blocked private request, reduced motion and the opt-in voice event path. Axe found zero violations at the audited desktop, tablet and mobile scene states after adjusting the heading and transcript accessibility. The loading measurements in the runner are loopback samples from four browser contexts and are unsuitable as public network performance estimates.

The build from that workstation verification contained 12 allowlisted files totaling 63,959 uncompressed bytes.

Browser provider event simulation verifies ordering and cancellation. Acoustic intelligibility, word error rate, lower-end GPU timing and cross-browser voice compatibility require separate observations.
