# Project evidence

The flagship Overview shows the problem, release status, stack and an engineering case study with a decision, trade-off, test coverage and scope. Architecture shows components in order and labels the component supported by the case-study implementation. The remaining components link to the architecture notes and are labeled design context. Source links use exact public commits. The case-study commit and the dated GitHub snapshot can differ. The deployment registry determines whether the app can offer a launch.

Use **Compare with** in an overview, or ask ISHU to compare projects. On wider screens the views sit side by side. On phones they stack in the same order. Each view gives the reader the project status, technology, evidence focus, scope and a link into the project.

## Verified journeys

1. **CommerceIQ architecture.** Open Projects → CommerceIQ, ask how it works internally, and open **Source files** with Enter. The view shows physical row lineage and links to the fixed-point ingestion implementation and regression tests. **Dataset API** is labeled design context and links to the architecture notes. **Media and live** reports that a verified live application is pending and presents no launch action. The case study covers ingestion and reconciliation. Publication and analytics have their own acceptance criteria. [Implementation](https://github.com/Ksatyam04/commerceiq/blob/51cac1454a44c7630710fa3a812186d0521af247/backend/app/ingestion.py) · [Regression tests](https://github.com/Ksatyam04/commerceiq/blob/51cac1454a44c7630710fa3a812186d0521af247/backend/tests/test_ingestion.py)
2. **OpsLedger comparison.** From the CommerceIQ overview, pick OpsLedger using the keyboard and submit. CommerceIQ appears first. The OpsLedger panel shows stable request identity and links to the canonicalization tests. Open OpsLedger → Source for the implementation, then use Escape to return to the comparison. The cited evidence covers request identity. Approval, worker delivery and recovery after a lost acknowledgment have separate workflow gates. The browser also checked a typed comparison with BookWise and its fixed synthetic catalog label. [Implementation](https://github.com/Ksatyam04/opsledger/blob/9800873cd2f1c5c522ddd80f78d7298d6aba17de/backend/app/canonical.py) · [Regression tests](https://github.com/Ksatyam04/opsledger/blob/9800873cd2f1c5c522ddd80f78d7298d6aba17de/backend/tests/test_canonical.py)

## Verification scope

On December 8, 2026, installed Chrome 158.0.8127.108 on Windows 11 passed both journeys against the local build at 1440×900, 1920×1080, 768×1024, 390×844 and 360×640, at device pixel ratio 1 with reduced motion. The browser checked focus, keyboard selection and activation, history, panel reflow and axe on the overview, expanded architecture and comparison. Axe reported zero violations on those scenes. The desktop run activated and rendered all five public GitHub destinations used by the two journeys, including the CommerceIQ architecture document. Direct unauthenticated requests also returned HTTP 200 for the case-study implementation, regression test and architecture paths for all four flagships.

The static build contained 19 allowlisted files and totaled 213,491 uncompressed bytes. All 39 unit tests passed. The local rendering verification used the working tree based on `3efd0ae61144df723d195de31cea71ef6a66f71d`. The baseline and candidate overview, architecture and comparison captures at the four matched sizes are in the ignored local `test-results/i04/` directory. The captures used only reviewed public project content.

The verification covers the local ISHU interface and navigation to public source. The flagship test suites themselves require their respective project environments. Real mobile devices, screen-reader review, owner visual approval and deployment of this ISHU change are outside the recorded run. Held-out evaluation still requires independently authored labels and approval of the frozen evaluator.

### Reproduce

```powershell
$env:ISHU_BROWSER = 'chrome'
$env:ISHU_VERIFY_PUBLIC_EVIDENCE = '1'
npm run accept:public
```

The local acceptance runner builds and serves the preview at `http://127.0.0.1:5117/ishu-ai/`. Omit `ISHU_VERIFY_PUBLIC_EVIDENCE` for offline verification of link identity and app behavior. The developer-authored prompts are covered by the existing holdout overlap checks.
