# Quality evaluation

## Development evaluation

The original regression set matched all 36 intent labels and all 14 expected destination IDs. The synthetic development diagnostic adds exact interpreter actions and catalog passage judgments. It produced three error cases and zero unexpected actions among cases labeled to abstain.

| Diagnostic metric | Observed | Target | Result |
| --- | ---: | ---: | --- |
| Intent accuracy | 19/21 (90.48%) | 90% | Met |
| Exact navigation accuracy | 16/18 (88.89%) | 95% | Missed |
| Mean passage recall@5 | 90.91% across 11 queries | 90% | Met |

| Diagnostic case | Observed error |
| --- | --- |
| `approval-paraphrase` | The interpreter returned the EvidenceOS project overview action. The expected intent and action both called for architecture. |
| `row-paraphrase` | Retrieval returned two passages and missed the labeled `commerceiq/source-files` passage. |
| `unnamed-retrieval-project` | The interpreter returned unsupported with no action. The label expected the EvidenceOS project. |

Both datasets are development fixtures. The independent holdout is pending a human-authored dataset and approval tied to the frozen evaluator. The CLI stopped with `Independent human holdout review is missing.` No holdout metrics or case-level errors were produced. The [evaluation protocol](../evaluation/README.md) describes the required review, private data custody and scoring run.

## Workstation verification

Verification on Windows with Node 24 and installed Edge used 1440×960, 768×1024, 390×844 and 360×640 viewports. The browser runner verified no page scroll, a painted canvas, text and key navigation, contextual architecture, project comparison, a missing live deployment, a blocked private request, reduced motion and the opt-in voice event path. Axe found zero violations at the audited desktop, tablet and mobile scene states after adjusting the heading and transcript accessibility. The loading measurements in the runner are loopback samples from four browser contexts and are unsuitable as public network performance estimates.

The static build is approximately 61 kB uncompressed.

Browser provider event simulation verifies ordering and cancellation. Acoustic intelligibility, word error rate, lower-end GPU timing and cross-browser voice compatibility require separate observations.
