# Initial release verification

The first public release was verified on 1 December 2026. The coordinator retains command receipts for the three initial milestones.

| Check | Observed result |
| --- | --- |
| Node unit suite | 9 passed |
| Development intent cases | 36 of 36 matched |
| Development navigation destinations | 14 of 14 matched |
| Edge browser journeys | Passed at 1440 and 390 CSS pixels, on localhost and the deployed site |
| Automated axe audit | Zero violations in the tested journeys and viewports |
| Public deployment | HTML, application module, stylesheet and project snapshot returned HTTP 200 |
| Private deployment boundary | Private companion route returned HTTP 404 |
| Local static build | 8 files, within the 220 KiB budget |

The browser journeys covered project selection, contextual architecture follow-up, an expanded component, unsupported private requests and window-width containment. Screenshots were inspected before reducing the desktop headline width and shortening the search placeholder. The public Pages build independently ran the unit and development evaluation checks.

These are development cases. Held-out intent and retrieval targets, speech recognition accuracy, actual microphone compatibility, and complete product video gates require separate evidence.
