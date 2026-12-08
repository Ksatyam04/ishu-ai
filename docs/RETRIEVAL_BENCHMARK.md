# Local retrieval benchmark

ISHU compared its public BM25 baseline with two optional CPU modes. MiniLM changed passage ranking without improving the scores on this sample. Adding SmolLM2 increased resource use and selected a less relevant approved fact on four follow-ups. The public interface uses BM25 and identifies it under **Settings → Knowledge mode**.

## Run it locally

Use Node 24 and a Windows x64 CPU for the recorded configuration. Install the optional runtime into the ignored cache, explicitly download and verify assets, then run the comparison.

```text
npm install --prefix .cache/i35/runtime --cache .cache/i35/npm --ignore-scripts --no-audit --no-fund --save-exact @huggingface/transformers@3.8.1
npm run benchmark:retrieval -- --prepare
npm run benchmark:retrieval
```

Preparation fetches public assets from Hugging Face. The runner verifies the exact byte counts and digests and disables remote model loading during inference. Keep `.cache/i35/` local. The npm runtime is separate from the model asset byte counts below. The static site and normal checks run without the optional runtime or weights.

Both loaded models use the pinned `model_quantized.onnx` INT8 export with Transformers.js 3.8.1 and ONNX Runtime CPU. The runner uses two intra-op threads and one inter-op thread. The model cards identify both models as Apache-2.0. [MiniLM ONNX revision](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9) · [SmolLM2 ONNX revision](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct/tree/12fd25f77366fa6b3b4b768ec3050bf629380bac) · [Transformers.js quantization](https://huggingface.co/docs/transformers.js/v3.8.1/en/guides/dtypes)

## What the comparison measures

BM25 runs ISHU's normal interpreter. MiniLM embeds the same 16 reviewed flagship passages and ranks them with cosine similarity. For an architecture answer, it can change the displayed passage within the project already resolved by the interpreter. SmolLM2 generates one token to choose from the semantic shortlist of up to three numbered passages. A valid number selects that passage verbatim. An invalid result falls back to the semantic choice. The router controls intent, citations, focus and actions in all three modes. Unsupported turns reach neither model.

The runner uses all 23 existing exposed diagnostic prompts and 47 turns across ten existing text scenarios. It checks 11 diagnostic relevance judgments, 23 architecture facts and all actions, including the three turns expecting no action. The diagnostic fact check identifies whether the displayed passage is among the judged sources. The scenario fact check looks for the existing required fragments in the answer. Scenario turns use the same in-memory router as the browser and exercise project switches, Back, comparisons, and education and employment context. A valid approved passage can still miss the specific fact the question asks for.

Each mode runs alone in a fresh Node process. Setup includes opening models from local storage and embedding the corpus. One architecture turn warms the runtime before five repetitions of the full sample. Turn latency includes retrieving the top five passages for judged prompts and excludes downloads, scoring, browser rendering and speech. Model bytes include ONNX, configuration and tokenizer files. Peak working set is the process-wide maximum RSS reported by Node in KiB, including native model allocations. OS file caching may affect startup time.

## Observed results

Measured December 9, 2026 with Node 24.18.0 on Windows x64 and an Intel Core i5-11300H CPU.

| Mode | Verified model bytes | Peak working set (KiB) | Setup / first architecture turn (ms) | All turns p50 / p95 (ms) | Architecture p50 / p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 | 0 | 56,904 | 0.060 / 7.661 | 0.190 / 0.804 | 0.311 / 0.858 |
| MiniLM | 23,685,047 | 206,072 | 2,982.544 / 10.788 | 0.203 / 3.772 | 2.762 / 5.150 |
| MiniLM and SmolLM2 | 162,942,341 | 843,488 | 1,476.970 / 283.138 | 0.349 / 190.960 | 159.579 / 204.419 |

Each row includes 350 warm turns and 115 warm architecture turns. SmolLM2 accounts for 139,257,294 bytes of the combined model files. Across the two runs, warm architecture p95 ranged from 0.621 to 0.858 ms for BM25, 3.945 to 5.150 ms for MiniLM, and 204.419 to 270.584 ms for the combined mode. The combined peak working set ranged from 688,872 to 843,488 KiB.

Both runs produced the same quality results. All three modes matched 70/70 intents and 67/67 expected navigation actions, with zero unexpected actions or context mismatches. Mean recall@5 was 100% across 11 judged diagnostic prompts in all modes. BM25 and MiniLM selected relevant facts on 23/23 judged architecture turns. SmolLM2 selected relevant facts on 19/23. It returned a valid number on all 19 eligible turns and changed five choices compared with semantic ranking. In the four regressions below, it selected `commerceiq/quality-checks` instead of `commerceiq/source-files`, omitting the row-identity fact.

| Regressed scenario | Turn |
| --- | ---: |
| `restore-focus-commerceiq-opsledger` | 6 |
| `restore-focus-sentinel-signals-commerceiq` | 3 |
| `restore-focus-commerceiq-billsense` | 5 |
| `compare-context-commerceiq-sentinel-signals` | 2 |

The comparison covers exposed synthetic fixtures on one CPU. The generative experiment measures constrained evidence selection. Free-form generation, browser model performance and independent human grounding review require separate evaluation. The existing one-time holdout gate remains in place.

The local static build was 223,079 bytes across 20 allowlisted files. The browser suite checked the active mode, text navigation and settings in Edge 158 at desktop, wide desktop, tablet, mobile and short mobile viewport sizes. The suite captured the settings view in the ignored `test-results/` directory.
