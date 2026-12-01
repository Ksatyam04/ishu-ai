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

`npm run evaluate` runs the development regression cases and scores intent accuracy, exact interpreter actions and passage recall@5 on a synthetic development diagnostic. The [quality evaluation report](docs/QUALITY_EVALUATION_REPORT.md) records the measured scores and errors. An independent human must supply and approve private labels for the frozen evaluator before the one-time holdout run. The holdout result is pending.
