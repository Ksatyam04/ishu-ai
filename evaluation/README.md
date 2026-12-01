# Portfolio evaluation

Run `npm run evaluate` with Node 24. The original `development.json` regression set retains its exit status and destination-ID counts. `diagnostic.json` adds synthetic, developer-labeled coverage for exact actions, abstention and passage relevance. The diagnostic compares its scores with the product targets and the command reports those results even when a diagnostic target is missed. Both fixtures are original project material. This evaluation uses the reviewed catalog and requires no external dataset or model.

## Metrics

| Metric | Scoring | Target |
| --- | --- | --- |
| Intent accuracy | Exact intent across all cases | 90% |
| Navigation accuracy | Exact validated action type and project ID, where applicable, among cases that expect an action | 95% |
| Recall@5 | Mean per-query fraction of labeled relevant passages in the five highest-scored catalog passages | 90% |

Cases that expect no action contribute to intent accuracy. Any action they produce is reported in `unexpectedActions` and the error list. Recall scores cases with at least one relevance judgment. A case with five or fewer positive-scoring results uses all those results. Recall measures catalog-wide BM25 retrieval before project selection, and navigation measures the interpreter's action rather than browser rendering or history state.

## Independent holdout

1. Freeze the system before examining holdout cases or predictions. Record the output of `npm run evaluate -- --fingerprint`. The fingerprint binds the interpreter, catalog, evaluator and development fixtures.
2. Have an independent human write and label original synthetic cases from the product contract and the reviewed catalog. Include project destinations, unsupported requests, multi-passage relevance, and English, Hindi and Hinglish phrasing. Check for prompts and close paraphrases used during development, including fixtures and test examples. The evaluator rejects normalized overlaps with either development dataset. Human review covers semantic overlap and relevance judgments.
3. The human reviewer keeps the cases and approval in the ignored `private/data/evaluation/<dataset-id>/` directory. Store cases in `cases.json`, record the SHA-256 of its exact bytes in `review.json`, and bind the approval to the frozen system fingerprint. The supervisor retains custody of the private approval and one-time attempt record.
4. After approval, run `npm run evaluate -- --holdout <dataset-id>` once. It reserves `attempt.json` before scoring, writes case-level errors to the private `report.json`, and prints aggregate metrics and an error count. The command exits nonzero if a target is missed or the gate cannot run. A scoring failure after reservation consumes that dataset. Keep the attempt record and use a fresh independently labeled dataset for a later evaluation after development changes.

### Local file contract

`cases.json` is a JSON object with `schemaVersion` set to `1`, `datasetId` and a nonempty `cases` array. Dataset IDs and case IDs are lowercase alphanumeric identifiers with optional hyphens and a maximum length of 64 characters. Each case has these fields.

| Field | Value |
| --- | --- |
| `id` | Unique case ID |
| `input` | Original synthetic prompt |
| `intent` | Expected intent from `answer`, `architecture`, `back`, `clarify`, `code`, `compare`, `demo`, `profile`, `project`, `projects`, `unsupported` |
| `action` | Valid action object, such as `{"type":"architecture","id":"commerceiq"}` or `{"type":"projects"}`, or `null` |
| `selectedProject` | Optional existing project ID for a contextual prompt |
| `relevantPassages` | Unique relevant passage IDs, or `null` when recall is unscored |

An overview passage uses `<project-id>/overview`. Component IDs use `<project-id>/<lowercase-component-name-with-hyphens>`, such as `opsledger/delivery-boundary`. Use catalog passages that directly support the request. The dataset must include at least one expected navigation action and at least one recall judgment.

`review.json` has `schemaVersion` set to `1`, the same `datasetId`, a private `reviewer` identifier, `approved` and `independentlyLabeled` both set to `true`, and lowercase `datasetSha256` and `systemSha256` digests. These fields record a real review. Local file validation verifies the digests and one-time reservation. Independent authorship and approval depend on human custody of the dataset and review files.
