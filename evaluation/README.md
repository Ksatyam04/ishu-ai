# Portfolio evaluation

Run `npm run evaluate` with Node 24. The original `development.json` regression set retains its exit status and destination-ID counts. `diagnostic.json` adds synthetic, developer-labeled coverage for exact actions, abstention and passage relevance. The diagnostic compares its scores with the product targets and the command reports those results even when a diagnostic target is missed. Both fixtures are original project material. This evaluation uses the reviewed catalog and requires no external dataset or model.

## Exposed conversation evaluation

Run `npm run evaluate -- --conversations`, also included in `python -m scripts.project verify`. The [corpus](conversation-corpus.mjs) exports original synthetic questions and scenarios. The bounded slices cover education records and subject aliases, reported employment and technology exposure, the eight approved project identities, and English, Hindi and Hinglish speech transcripts.

| Slice | Standalone questions | Multi-turn scenarios |
| --- | ---: | ---: |
| Academic | 179 | 9 |
| Employment | 106 | 4 |
| Project | 222 | 112 |
| Voice | 54 | 5 |
| Total | 561 | 130 |

Each standalone question starts a fresh session. Each scenario starts a fresh session and uses the state produced by its previous turns. The project scenarios use two workflows across ordered project pairs. One compares the focused project with a named project, and the other switches focus and checks that Back restores the first project before another follow-up. Profile scenarios check school and employment follow-ups, including Back after opening a project. Voice injects interim and final provider events and a permission denial into the public speech adapter. Acoustic recognition and audible playback require separate browser and human checks.

Labels specify the expected intent, reviewed source IDs, required answer fragments and exact validated scene action or null. Some turns also check the restored view, project focus or profile text. Profile source IDs refer to approved public-profile records. Project source IDs bind to approved catalog identities and their public repository citations. Subject and overview expectations derive from reviewed catalog data. Other fragments are developer-authored checks for facts or limits. A scenario passes when every turn meets its assertions. Human grounding review and held-out metrics remain separate release gates.

The command accepts only the built-in fixtures. It exits nonzero on a failed assertion and writes each failed turn to an ignored `test-results/conversations-*.json` report. Each row records the fixture ID, turn, slice, synthetic input, failed checks and expected values alongside the actual intent, citations, returned text and validated action. The report also captures the resulting view and focus. The console prints counts and the path. The visitor app collects no evaluation traces. Both the corpus and reports are outside the Pages allowlist.

## Optional retrieval benchmark

`npm run benchmark:retrieval` compares the public baseline with two opt-in CPU candidates using the 23 diagnostic prompts and 10 text scenarios from the exposed corpus. It scores global passage recall on the diagnostic judgments, the relevance of the displayed architecture fact and exact actions, including unexpected actions. Scenario turns additionally test answer fragments for architecture facts and check expected view and project focus. It reports model byte counts, working set and latency distributions alongside quality deltas. [Setup and measured results](../docs/RETRIEVAL_BENCHMARK.md)

## Metrics

| Metric | Scoring | Target |
| --- | --- | --- |
| Intent accuracy | Exact intent across all cases | 90% |
| Navigation accuracy | Exact validated action and destination, including ordered comparison IDs, among cases that expect an action | 95% |
| Recall@5 | Mean per-query fraction of labeled relevant passages in the five highest-scored catalog passages | 90% |

Cases that expect no action contribute to intent accuracy. Any action they produce is reported in `unexpectedActions` and the error list. Recall scores cases with at least one relevance judgment. A case with five or fewer positive-scoring results uses all those results. Recall measures BM25 retrieval across the four flagship projects indexed by the interpreter before project selection. The target comparison uses the exact mean of the per-query recall fractions. Navigation measures the interpreter action for flagship and earlier projects. Comparison mismatches record the expected and actual ordered IDs in the case errors. Browser rendering, scene-specific commands and history state have separate checks.

For each retrieval miss, the case error records `retrieval.expected`, `retrieval.topFive` and `retrieval.missing`. Divide the number of expected passages present in `topFive` by the number of expected passages to recover that query's recall@5. For a holdout, these details stay in the private report.

For comparisons that explicitly name multiple projects, label the IDs in the order the projects are mentioned. For a comparison with the currently selected project and one named project, put the selected project first when it is distinct.

## Independent holdout

1. Set `ISHU_EXPOSED_CORPUS_DIR` to `reference/ISHU_Professional_Transformation_Pack/evaluation` inside the verified local mission pack. In PowerShell, use `$env:ISHU_EXPOSED_CORPUS_DIR = Join-Path $packRoot 'reference/ISHU_Professional_Transformation_Pack/evaluation'`, where `$packRoot` is the extracted directory identified in the workspace mission. The fingerprint and holdout commands require the exact `development.jsonl` and `challenge_candidates_EXPOSED.jsonl` files. Their bytes must match the verified pack manifest digests. The default development command and project checks run without the pack.
2. Freeze the checkout and Node runtime used for scoring before examining holdout cases or predictions. Record the output of `npm run evaluate -- --fingerprint` from that environment. The fingerprint binds the exact bytes of the interpreter and its catalog, public profile, project evidence, launch resolver and deployment registry. It also covers the evaluator, shared conversation state, speech pronunciation rules, prompt exclusion sources including both the conversation corpus and two pack files, and the Node, V8, ICU and Unicode versions, platform and CPU architecture. Run the approved evaluation from that same checkout and runtime. If the fingerprint changes before an attempt, have the independent reviewer bind approval to the new freeze before scoring.
3. Have an independent human write and label original synthetic cases from the product contract and reviewed public catalog without access to the evaluator's predictions. Include project destinations, unsupported requests, multi-passage relevance, and English, Hindi and Hinglish phrasing. The runner rejects normalized matches with all standalone questions and scenario turns from the exposed conversation corpus, other bundled fixtures, shared regression prompts and catalog search queries, direct literals in browser and interpreter checks, generated profile score questions, UI examples and the 1,112 turns from the pack's 302 development conversations and 60 exposed challenge candidates. The reviewer checks for other prior exposure, close paraphrases and valid relevance judgments. The pack's broader multi-turn, browser and audio protocol requires separate recorded evidence. [Scorer fixtures](scoring-fixtures.mjs) and [shared regression prompts](regression-prompts.mjs)
4. The human reviewer keeps the cases and approval in the ignored `private/data/evaluation/<dataset-id>/` directory. Store cases in `cases.json` and bind the approval to the dataset digest and frozen system fingerprint. On Windows, get the lowercase SHA-256 of the exact case file with `(Get-FileHash -Algorithm SHA256 -LiteralPath $casesPath).Hash.ToLowerInvariant()`, where `$casesPath` is the local path to `cases.json`.
5. After approval, run `npm run evaluate -- --holdout <dataset-id>` once. It reserves `attempt.json` before scoring, writes case-level errors to the private `report.json`, and prints aggregate metrics and an error count. The command exits nonzero if a target is missed or the gate cannot run. A scoring failure after reservation consumes that dataset. Either a recorded attempt or an existing report blocks a retry before the evaluator opens the review or cases. The supervisor retains custody of these files and uses a fresh independently labeled dataset for a later evaluation after development changes.

The [quality evaluation report](../docs/QUALITY_EVALUATION_REPORT.md) records the development results and the current holdout status.

For overlap screening, prompt matching removes Unicode format controls and default-ignorable code points such as combining grapheme joiners and variation selectors. It applies Unicode compatibility normalization, extracts sequences of letters and numbers with their attached combining marks, and then normalizes technical aliases with the interpreter's normalizer. The runner maps whole catalog aliases, display names and their forms from the speech adapter to a common form. It allows missing internal spaces in spoken and descriptive aliases and in display names, including the `and` spelling for `&`. `Show Commerce I.Q.` matches `Show CommerceIQ`, and `Compare CommerceIQ with the bookrecommender` matches `Compare CommerceIQ with BookWise`. Unattached marks alone produce a blank prompt. The screening also catches variants such as `out.box` for `out box` before reserving an attempt. Scoring passes the original prompt to the interpreter. Literal-call screening covers direct `ask()` and `interpret()` arguments in the listed sources. The shared fixtures cover inputs passed through variables, including the malformed-context test prompt and inputs used directly by normalization and lexical ranking tests. The reviewer checks close paraphrases and prior exposure beyond these sources. [Shared regression prompts](regression-prompts.mjs) · [Scorer fixtures](scoring-fixtures.mjs)

### Local file contract

Save both JSON files as UTF-8. An optional UTF-8 byte order mark is accepted and forms part of the exact `cases.json` digest. Compute the digest after saving the final file. Both files accept only the fields listed below, including at the top level. Keep any additional reviewer notes or mission-pack manifests in separate private records.

`cases.json` is a JSON object with `schemaVersion` set to `1`, `datasetId` and a nonempty `cases` array. Dataset IDs and case IDs are lowercase alphanumeric identifiers with optional hyphens and a maximum length of 64 characters. Each case has these fields.

| Field | Value |
| --- | --- |
| `id` | Unique case ID |
| `input` | Original synthetic prompt |
| `intent` | Expected intent from `answer`, `architecture`, `back`, `clarify`, `code`, `compare`, `demo`, `profile`, `project`, `projects`, `unsupported` |
| `action` | Exact action object or `null`. Examples include `{"type":"architecture","id":"commerceiq"}`, `{"type":"earlier-project","legacyId":"bookwise"}` and `{"type":"projects"}` |
| `comparisonIds` | Required when `intent` is `compare`, with `action` set to `{"type":"projects"}`. Supply at least two distinct known project IDs in the expected display order. Omit it from other cases. |
| `selectedProject` | Optional known flagship or earlier project ID for a contextual prompt |
| `relevantPassages` | Unique relevant passage IDs, or `null` when recall is unscored |

The runner rejects unrecognized case fields before reserving the attempt. A misspelled `selectedProject` would otherwise cause a contextual prompt to be scored without its intended project.

An overview passage uses `<project-id>/overview`. Component IDs use `<project-id>/<lowercase-component-name-with-hyphens>`, such as `opsledger/delivery-boundary`. Use [reviewed catalog passages](../site/catalog.mjs) that directly support the request. To list the exact available IDs without executing a prediction, run `node --input-type=module -e "import { passageIds } from './site/intelligence.mjs'; console.log(passageIds.join('\n'))"` from the frozen checkout. The dataset must include at least one expected navigation action and at least one recall judgment.

`review.json` has `schemaVersion` set to `1`, the same `datasetId`, a private `reviewer` identifier, `approved` and `independentlyLabeled` both set to `true`, and lowercase `datasetSha256` and `systemSha256` digests. These fields record a real review. Local file validation verifies the digests and one-time reservation. Independent authorship and approval depend on human custody of the dataset and review files.
