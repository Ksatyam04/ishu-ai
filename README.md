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

`npm run evaluate` runs the existing development regression cases and reports intent accuracy, exact navigation and passage recall@5 on a separate synthetic development diagnostic. Independent holdout scoring requires a local human review and a one-time run. The recorded metrics are development results.
