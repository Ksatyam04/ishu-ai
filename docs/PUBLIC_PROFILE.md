# Approved public profile

The editable public catalogue lives at `site/knowledge/public-profile.json`. It contains the fields explicitly approved by the owner on December 2, 2026. Academic values were provided as document-derived summaries. Employment, separation, project exposure, internship and availability are candidate-reported. The site uses these declared sources and publishes no underlying documents.

`profile.mjs` indexes approved subjects and aliases, resolves school, degree and employment context, and computes school aggregates from subject marks and an explicit calculation method. The public routing is deterministic. It offers source summaries, answers checked values and abstains on unavailable or restricted fields.

Run `npm run validate:profile` to check approval, schema, unique IDs, ranges and basic contradictions. Run `npm run accept:public` to validate and build, execute the focused academic and employment journey and existing browser suite, and verify private routes are absent. The command writes a machine-readable report under `test-results`. Pass the exact public Pages URL after `--` to check its deployed data and browser behavior against the source revision.
