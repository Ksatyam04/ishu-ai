# Quality evaluation

## Exposed conversation evaluation

The I34 run on Node 24.18.0 passed 561 standalone questions and all 539 turns across 130 multi-turn scenarios. The cases and labels were available during development. The run exercised the same local conversation state and action validator as the browser. The voice cases used simulated recognition events and transcripts.

The same evaluator reproduced 46 failed turns using the prior profile and interpreter at `fa80180`. A Node.js query returned JavaScript, a scoped school subject query returned the overall result, and the original inventory application's database question returned browser-demo persistence. A Hindi PCM query used the default school aggregate. The updated public rules resolve these cases. A separate failure-path test deliberately paired an approved profile expectation with a refusal prompt. The command exited nonzero and recorded the mismatches in intent, evidence, returned text and validated action in the local report.

The verified mission-pack fingerprint succeeded. The holdout gate regression rejected an exposed question, a later scenario turn and a spoken alias variant before reservation. Independent human review and held-out metrics are pending. Local Chrome acceptance passed the desktop and mobile profile and project journeys, the preview privacy check, simulated recognition and studio playback. [Corpus and scoring instructions](../evaluation/README.md#exposed-conversation-evaluation)

## Development evaluation

The local run on 2026-12-08 with Node 24.18.0 matched all 36 intent labels and all 14 expected destination IDs in the original regression set. The synthetic development diagnostic checked ordered comparison IDs and had zero case errors and zero unexpected actions. All data used in this run was available during development.

| Diagnostic metric | Observed | Target | Result |
| --- | ---: | ---: | --- |
| Intent accuracy | 23/23 (100%) | 90% | Met |
| Exact navigation accuracy, including comparison order | 20/20 (100%) | 95% | Met |
| Mean passage recall@5 | 100% across 11 queries | 90% | Met |

Adding two exposed comparison cases revealed that the interpreter sorted flagship pairs by catalog order and put earlier projects first in mixed pairs. Before the fix, navigation scored 18/20 (90%) against the 95% target. Intent was 23/23 and mean recall@5 was 100% across 11 judged queries in both runs. After ordering named projects by first mention, both cases passed.

| Diagnostic case | Expected order | Observed before the fix |
| --- | --- | --- |
| `flagship-comparison-order` | Sentinel Signals, CommerceIQ | CommerceIQ, Sentinel Signals |
| `cross-catalog-comparison-order` | CommerceIQ, BookWise | BookWise, CommerceIQ |

Project tests passed 39/39, and project verification reproduced the diagnostic scores and validated the 19-file, 207,069-byte allowlisted build. Local Chrome acceptance passed. The conversation checks confirmed the expected headings for both comparisons at 1440×900 and 390×844, with zero axe violations at those sizes.

An earlier development checkpoint measured 19/21 intent, 16/18 navigation and full recall on 10/11 judged queries. It missed the navigation target. These three previously recorded errors did not reproduce at the current checkpoint.

| Diagnostic case | Previously observed error |
| --- | --- |
| `approval-paraphrase` | The interpreter returned the EvidenceOS project overview action. The expected intent and action both called for architecture. |
| `row-paraphrase` | Retrieval returned `commerceiq/overview` and `sentinel-signals/feature-extraction` and missed the labeled `commerceiq/source-files` passage. |
| `unnamed-retrieval-project` | The interpreter returned unsupported with no action. The label expected the EvidenceOS project. |

## Independent holdout status

The independent holdout is pending a human-authored dataset and approval tied to the frozen evaluator. On 2026-12-08, the fingerprint command succeeded after verification of both mission-pack files covering 1,112 exposed turns. The holdout command exited 1 with `Independent human holdout review is missing.` The probe created neither a dataset directory nor an attempt. Held-out intent, navigation, recall@5 and case errors remain unmeasured. [Independent labeling and one-time scoring protocol](../evaluation/README.md)

The latest I03 recheck reproduced the runner accepting `Show Commerce I.Q.` even though `Show CommerceIQ` was already exposed and ISHU pronounces the name as `Commerce I Q`. The runner now uses the speech adapter's project-name forms for screening and rejects both spellings before writing an attempt or report. The fingerprint now binds the speech module. All 39 project tests passed, and project verification reproduced the development scores and 19-file build at 207,069 uncompressed bytes. Local Chrome acceptance passed at four viewports, including the profile and project journeys, studio audio playback and stop, and the preview's private path check.

An earlier I03 recheck reproduced overlap with exposed prompts when spaces were omitted from `stock register` and `the book recommender`. Both variants now fail screening before the runner creates an attempt or report. A separate synthetic gate fixture deliberately expected the architecture action for a project overview prompt. Its private report recorded the intent and action mismatches and one missing passage out of two. The fixture scored 0% intent against 90%, 0% navigation against 95%, and 50% recall@5 against 90%. Only one concurrent invocation obtained the attempt. All 39 project tests passed. Project verification reproduced the development scores and built 19 allowlisted files totaling 207,069 uncompressed bytes. Local Chrome acceptance passed four viewports, desktop and mobile conversations, studio audio playback and stop, and the preview's private path boundary.

The 2026-12-08 scorer recheck found that retrieval errors omitted the full set of expected passages, which made the query's recall impossible to calculate from the error alone. The error now records the expected, returned and missing passages. An isolated synthetic gate test saved a wrong navigation action and a one-of-two retrieval result with the details needed to reproduce the 50% recall@5 score. Both errors stayed in the private test report, and only one concurrent invocation obtained the attempt. This exercised reporting below the navigation and recall targets. Project tests passed 39/39, and project verification reproduced the development scores above and the 19-file build at 207,069 uncompressed bytes.

The synthetic gate test reproduced acceptance of `Show commerce eye q` even though the development set already contains `Show commerce eye cue`. The updated gate rejects that variant, other spoken aliases and descriptive substitutions such as `BookWise` for `the book recommender` before creating an attempt or report. All 39 project tests passed. Project verification reproduced the development scores above and validated the 19-file build at 207,069 uncompressed bytes. Local Chrome acceptance passed the four viewport checks, desktop and mobile conversations, studio audio playback and stop, and the preview's private path check.

An overlap regression reproduced the gate accepting `Show Office & Inventory Management`, a variant of the exposed browser fixture `Show Office and Inventory Management`. The updated gate rejects the ampersand and compact spellings before creating an attempt or report. All 39 project tests passed. Project verification reproduced the 23/23 intent, 20/20 navigation and full recall@5 on 11 judged development queries, and the 19-file build totaled 207,069 uncompressed bytes. Local Chrome acceptance passed across four workstation viewports and verified the desktop and mobile conversation journeys and the preview's private path boundary.

## Earlier evaluation gate regressions

The earlier notes below refer to the 21-case development diagnostic and its corresponding builds.

The synthetic overlap regression reproduced a prompt from the exposed CommerceIQ and Sentinel Signals diagnostic passing the gate when `Sentinel Signals` was written as `SentinelSignals`. The updated gate rejects that variant before writing an attempt or report. Project tests passed 39/39, and project verification reproduced the development scores above and the 19-file, 206,301-byte allowlisted build. The pack fingerprint and missing-review probe both behaved as described above with the updated evaluator. Local Chrome acceptance initially failed at the canvas paint assertion. The retry passed four workstation viewports, both desktop and mobile conversation journeys, studio audio playback and stop, and the preview's private path check.

The comparison regression initially scored both synthetic actions as correct even though one returned the projects in reverse label order. With ordered IDs in the scorer, it records that case error and credits 1 of 2 actions, below the 95% navigation target in that fixture. Both comparison routes now supply their canonical IDs. All 39 project tests passed and the static build contained 19 allowlisted files totaling 206,301 uncompressed bytes. The first local Chrome acceptance run failed at the initial canvas paint check. The retry passed all four viewports, the profile and project journeys, studio playback and stop, and the preview's private path check.

In a synthetic gate regression, `Open Book-Wise` passed screening despite the exposed browser prompt `Open BookWise`. Screening now folds spacing variants of catalog aliases. The regression rejects the BookWise variant and the equivalent `Bill Sense` and `BillSense` forms before creating an attempt or report. All 38 tests passed. Project verification reproduced the development scores and validated 19 allowlisted files totaling 206,358 uncompressed bytes. Local Chrome acceptance passed at four viewports and verified the profile and project journeys, voice controls, studio audio playback and stop, and the preview's private-route check.

An isolated regression changed the bytes of `site/project-evidence.mjs`, which the interpreter imports for source citations. The old fingerprint stayed the same. The updated fingerprint changed in the same regression. All 38 project tests passed and project verification reproduced the development figures above and validated the 19-file allowlisted build at 206,358 uncompressed bytes. Local Chrome acceptance passed the four viewport checks, desktop and mobile profile and project journeys, simulated voice events, studio audio playback and stop, and the preview's private-route check.

The synthetic gate test initially accepted variants of two exposed browser search inputs, `postgres retry` and `no project matches this`. The browser checks and evaluator now share the catalog search inputs. The regression verifies that the gate rejects both variants before creating an attempt or report. All 35 project tests passed and project verification reproduced the development scores above and the 19-file static build at 201,209 uncompressed bytes. Local Chrome acceptance passed the catalog search checks at all four viewports and verified the preview's private path boundary.

An I03 recheck reproduced two schema defects in synthetic gate tests. The runner scored a fixture whose review included `previouslyExposed: true` and a separate fixture whose dataset included `partition: "development_exposed"`. It now rejects unknown fields in both files before creating an attempt or report. All 35 project tests passed on Node 24.18.0. Project verification reproduced the development results above and built 19 allowlisted files totaling 201,209 uncompressed bytes. These checks verified the local harness and development diagnostic.

The I03 recheck found two validation defects using synthetic fixtures. A prompt consisting entirely of unattached combining marks passed the blank check. A punctuation variant of the exposed malformed-context fixture also passed overlap screening and reserved an attempt in the synthetic test directory. Both regression cases now pass. On Node 24.18.0, all 35 tests passed, project verification reproduced the development scores above, and the allowlisted build contained 19 files and 201,209 uncompressed bytes. The updated evaluator fingerprint succeeded against the verified pack files. The missing-review probe used the production CLI and reserved no attempt.

The previous fingerprint allowed a synthetic fixture to score after the test simulated a different Node version. The fingerprint now binds the runtime. The regression verifies that simulated changes to either the Node or Unicode version reject the review before writing an attempt or report. All 34 project tests passed on Node 24.18.0. Project verification reproduced the development scores above and validated the 19-file, 201,209-byte allowlisted build.

The lexical ranking regression's `postgres` query was missing from the exclusion list. A synthetic gate test reproduced the evaluator accepting its normalized equivalent `POSTGRESQL!!!`. The gate now screens both the ranking query and the technical alias regression input through the shared prompt module, with a test that checks rejection before either a reservation or report is written. The development scores above reproduced after the fix.

The I03 schema regression reproduced a synthetic case with `selectedProjet` passing validation and being scored without the intended project context. The evaluator now rejects unknown fields before writing an attempt or report. All 34 tests passed after the fix. The project verification reproduced the development targets above and validated the 19-file static build at 201,209 uncompressed bytes.

The 2026-12-05 I03 recheck reproduced a false acceptance in a synthetic gate fixture when an exposed diagnostic prompt changed `out box` to `out.box`. The gate now rejects that variant and `spreadsheet-position` in place of `spreadsheet position` before reserving an attempt. The evaluator's fingerprint succeeded with the verified pack after the change, and the missing-review probe exited 1 without creating a dataset directory.

The 2026-12-05 gate regression reproduced a false acceptance of an exposed Hindi regression prompt after insertion of a zero-width joiner. With the fix, the synthetic fixture is rejected as an overlapping prompt before an attempt is reserved. The same test verifies that concurrent submissions of an eligible synthetic fixture reserve one attempt and that its action mismatch stays in the local report.

A follow-up on 2026-12-05 reproduced two more false acceptances in the overlap check. A combining grapheme joiner inside the Hindi CommerceIQ prompt and a variation selector inside its English alias passed validation. The gate now rejects both synthetic variants before creating an attempt or report. The verified-pack fingerprint command succeeded after the fix, and the missing-review probe again exited 1 without creating a dataset directory. These results verify the gate using exposed prompts. The independent metrics and target comparisons still require the human-reviewed dataset.

The navigation scorer previously credited an `earlier-project` action aimed at BookWise when the expected destination was BillSense. A synthetic regression now records the mismatch and credits the correct contextual BookWise action, for 1 of 2 correct actions in that fixture. A second regression reproduced the gate accepting a previously exposed browser prompt. The gate now rejects that prompt and the additional tested browser and interpreter literals before reservation. The gate test also verifies exact input digests, one reservation under concurrent attempts, retry rejection, and case-level errors confined to the local report.

Before the mission-pack exclusion check, a synthetic gate probe accepted a prompt from each of the two exposed corpora. The rerun verified both file digests, loaded all 1,112 exposed turns and rejected both prompts before writing an attempt or report. This exercised the gate with exposed material. The local regression also checks missing and altered corpus files, fingerprint changes when corpus bytes change, and normalized overlap on a later conversation turn.

On 2026-12-04, an in-memory probe using the verified pack reproduced another exposure error. The runner accepted “What can you help me with?” from an array in a profile regression test. The test now reads its assistant identity prompts from the shared exclusion fixture. The same probe returned `Blank or overlapping prompt at row 1.` before reservation, and the project regression checks the same prompt with different case and punctuation.

On 2026-12-05, `C:\Python312\python.exe scripts/project.py test` passed all 34 tests. `C:\Python312\python.exe scripts/project.py verify` reproduced the development scores and validated a static artifact of 19 allowlisted files and 201,209 uncompressed bytes.

On 2026-12-03, the local `npm run accept:public` check timed out during the initial Edge navigation. The rerun with `ISHU_BROWSER=chrome` passed all four workstation viewports, both profile and project journeys, studio audio playback and stop, and the preview's public asset and private path checks.

On 2026-12-05, the same Chrome acceptance check passed again against the local preview. It reported zero accessibility violations in the audited views and confirmed studio playback and stop. Speech recognition used simulated provider events.

During the I03 schema recheck, both Chrome acceptance attempts passed the four viewport checks and simulated voice events, then timed out waiting for studio playback to advance past 0.35 seconds. Standalone checks against the local preview passed the desktop and mobile profile and project journeys and verified the public assets and private path boundary.

## Workstation verification

The earlier workstation verification on Windows with Node 24 and installed Edge used 1440×960, 768×1024, 390×844 and 360×640 viewports. The browser runner verified no page scroll, a painted canvas, text and key navigation, contextual architecture, project comparison, a missing live deployment, a blocked private request, reduced motion and the opt-in voice event path. Axe found zero violations at the audited desktop, tablet and mobile scene states after adjusting the heading and transcript accessibility. The loading measurements in the runner are loopback samples from four browser contexts and are unsuitable as public network performance estimates.

The build from that workstation verification contained 12 allowlisted files totaling 63,959 uncompressed bytes.

Browser provider event simulation verifies ordering and cancellation. Acoustic intelligibility, word error rate, lower-end GPU timing and cross-browser voice compatibility require separate observations.
