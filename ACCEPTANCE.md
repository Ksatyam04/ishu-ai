# Acceptance and quality gates

- Public text and project navigation must work without a microphone. Speak only after a visitor enables voice. Keep transcripts in memory and provide cancellation.
- Evaluate navigation at 95% or higher, intent at 90% or higher on a separate held-out set, and retrieval at 90% recall@5. These are targets.
- Expand toward 250 representative cases covering factual grounding, unsupported requests, technical terms, Hindi and Hinglish, browser failures, and unauthorized actions.
- Public builds ship only allowlisted assets. Actions and links resolve through known routes and identifiers. Keep private data, GitHub credentials and model services outside the bundle.
- Flagship presentations use checked public source and recorded evidence. Label development status and differentiate architecture contracts from implementation.
- Test desktop and mobile layouts in an installed browser, keyboard navigation, reduced motion, and automated accessibility. Treat audio compatibility and speech accuracy as distinct checks.
- Release checks include a successful Pages deployment, live HTTPS, verified public assets and a static output budget of 220 KiB uncompressed.
