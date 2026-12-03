export const previews = {
  bookwise: {
    path: 'media/preview-bookwise.jpg',
    sha256: '94c2da51c2d9ef2ab002472842b7b9daa2f9c9f7ab604d4b48de33c42887f9f8',
    alt: 'BookWise recommends related books after Maps at Low Tide is selected.',
    result: 'Select a book and see why related titles ranked.',
  },
  billsense: {
    path: 'media/preview-billsense.jpg',
    sha256: '30576924d739578b1ea769fc96e8c87980d1713d288eae0accba1aeaeaa293cf',
    alt: 'BillSense calculates a synthetic 187 kWh bill totaling ₹1,149.04 and displays the breakdown.',
    result: 'Recalculate a 187 kWh bill and inspect each charge.',
  },
  inventory: {
    path: 'media/preview-inventory.jpg',
    sha256: '228dee1df0323ef49b36e894d0faa1f5654a9bc5168a8594b265a28becef2cd4',
    alt: 'The stock register shows item balances and one saved movement after recording a receipt.',
    result: 'Record a stock movement and check the saved balance.',
  },
};

export const caseStudies = {
  commerceiq: {
    title: 'Trace a total back to the spreadsheet',
    decision: 'Keep the original row number and calculate signed amounts in fixed point. That lets a reviewer reconcile a return or rejected row with the source spreadsheet.',
    checks: 'The published suite covers exact CSV reconciliation, physical row lineage, and totals that are independent of the caller’s decimal precision.',
    boundary: 'This evidence covers ingestion and reconciliation. The complete publication and analytics workflow has its own acceptance criteria.',
    commit: '51cac1454a44c7630710fa3a812186d0521af247',
    code: 'backend/app/ingestion.py',
    tests: 'backend/tests/test_ingestion.py',
  },
  opsledger: {
    title: 'Give retries a stable request identity',
    decision: 'Canonicalize the adjustment before hashing it. Equivalent object key orders produce the same identity while meaningful array order is preserved.',
    checks: 'The published suite checks the exact serialized bytes and digest, equivalent key orders, and rejection of ambiguous JSON.',
    boundary: 'This evidence covers request identity. Approval, worker delivery, and recovery after a lost acknowledgment are separate workflow gates.',
    commit: '9800873cd2f1c5c522ddd80f78d7298d6aba17de',
    code: 'backend/app/canonical.py',
    tests: 'backend/tests/test_canonical.py',
  },
  'sentinel-signals': {
    title: 'Validate sensor cycles before modeling',
    decision: 'Validate the declared channels and sample shape at intake. Keep cycle context in rejections so a reviewer can track down incompatible inputs.',
    checks: 'The published suite exercises compatible samples, invalid manifests, and shape and size limits.',
    boundary: 'These checks cover archive validation. Model performance requires an independently evaluated held-out experiment.',
    commit: '2581506c862291d3f3cd415d8351796f5a240b81',
    code: 'backend/app/archives.py',
    tests: 'backend/tests/test_archives.py',
  },
  evidenceos: {
    title: 'Keep extracted text tied to its source',
    decision: 'Retain headings and source anchors during extraction. Hash the upload for identity and discard active HTML before text goes downstream.',
    checks: 'The published suite checks source anchors, ignored active content, stable hashing and bounded parsing.',
    boundary: 'These checks cover document extraction. Ranking and answer support require separate retrieval and generation evaluations.',
    commit: '72f674e8179b82cf6915d5f94821918785562444',
    code: 'backend/app/upload_parser.py',
    tests: 'backend/tests/test_upload_parser.py',
  },
};
