# ISHU

**Intelligent System for Human Understanding** is Satyam Kumar’s interactive engineering portfolio. The public app offers local grounded retrieval, context-aware project presentations, approved GitHub evidence and optional browser voice.

[Open the published portfolio](https://ksatyam04.github.io/ishu-ai/)

```text
npm ci
npm test
npm run evaluate
npm run build
npm run preview
```

Open the local URL printed by the preview server. The public renderer does not need the private companion, a speech model download, or a dedicated inference server.

- [Product specification](SPEC.md)
- [Architecture](ARCHITECTURE.md)
- [Quality gates](ACCEPTANCE.md)
- [Security and privacy](SECURITY.md)
- [Improvement backlog](IMPROVEMENT_BACKLOG.md)
- [Interview preparation](INTERVIEW.md)
- [Evaluation and holdout review](evaluation/README.md)
- [Recorded verification](docs/test-results.md)

Knowledge discovery is review-based. Run `npm run sync` to refresh approved public information and generate a local discovery queue.

`npm run evaluate` runs the development regressions and scores intent accuracy, exact interpreter navigation and passage recall@5 on a synthetic development diagnostic. Named project comparisons follow the order in which the visitor mentions the projects. The latest diagnostic matched 23 of 23 intent labels and 20 of 20 navigation labels, with full recall@5 on 11 of 11 judged prompts. All three development targets were met. [Scores and observed errors](docs/QUALITY_EVALUATION_REPORT.md)

Held-out intent, navigation and recall@5 are pending an independently labeled dataset and human approval for the exact cases and frozen evaluator. Set `ISHU_EXPOSED_CORPUS_DIR` to the verified mission pack's evaluation directory before using `npm run evaluate -- --fingerprint` or `npm run evaluate -- --holdout <dataset-id>`. Use the same checkout and Node runtime for both commands. Before reserving an attempt, the runner rejects blank prompts and normalized matches to its exposure sources, including substitutions with reviewed spoken and descriptive project aliases such as `Commerce Eye Q` and `the book recommender`. After scoring, it saves case-level errors in a private report. Retrieval errors include the full relevance judgment, the returned passage IDs and the misses. The command prints aggregate scores against the 90% intent, 95% navigation and 90% recall@5 targets. [Holdout protocol](evaluation/README.md)
