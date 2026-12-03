export const owner = 'Ksatyam04';
export const profile = {
  name: 'Satyam Kumar',
  intro: 'I’m ISHU, the personal AI assistant of Satyam Kumar. Explore his engineering projects, ask how they work, or inspect the evidence behind them.',
  overview: 'Satyam Kumar is the creator of ISHU. His public engineering portfolio includes commerce data quality, reliable operations, industrial sensor analysis and evidence retrieval. These projects are AI-assisted and are at different stages of development.',
};

export const projects = [
  {
    id: 'commerceiq', name: 'CommerceIQ', area: 'Data engineering', mark: '01', color: 'mint',
    summary: 'From raw commerce records to an auditable version of the data.',
    problem: 'Commerce spreadsheets can have inconsistent formats, missing values, and totals that are difficult to reconcile.',
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'CSV / XLSX'],
    aliases: ['commerce iq', 'commerce eye cue', 'commerce eye q', 'कॉमर्स आई क्यू'],
    concepts: 'spreadsheet import decimal normalization data ingestion dataset parsing quality reconciliation commerce',
    components: [
      ['Source files', 'The CSV and XLSX readers preserve physical row identity for validation and exact decimal reconciliation. Validation can trace rejected records to their original source row number.'],
      ['Quality checks', 'The ingestion code checks malformed inputs, archive bounds and mapping rules before analytics.'],
      ['Dataset API', 'The API contract separates dataset access by tenant and defines version publication as a distinct step.'],
    ],
    code: ['backend/app/csv_source.py', 'backend/app/ingestion.py'],
  },
  {
    id: 'opsledger', name: 'OpsLedger', area: 'Backend engineering', mark: '02', color: 'blue',
    summary: 'Reliable operational workflows with a traceable record of each action.',
    problem: 'Approval and delivery systems need a clear history and safe retry behavior when requests or workers fail.',
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'TypeScript'],
    aliases: ['ops ledger', 'ops led jer', 'ऑप्स लेजर'],
    concepts: 'approvals transactional outbox idempotency retry audit inventory reliable delivery operations',
    components: [
      ['Request gateway', 'The API and project specification define permission-aware operations and request validation.'],
      ['Transactional state', 'The schema models workflows and audit records. Transaction boundaries are part of the implementation contract.'],
      ['Delivery boundary', 'The outbox design separates database updates from delivery work so retries can be tracked.'],
    ],
    code: ['backend/app/main.py', 'schema.sql'],
  },
  {
    id: 'sentinel-signals', name: 'Sentinel Signals', area: 'Machine learning', mark: '03', color: 'amber',
    summary: 'A measured path from industrial sensor data to a versioned model.',
    problem: 'Industrial signals require careful validation and a reproducible evaluation protocol before model outputs can be trusted.',
    stack: ['Python', 'PostgreSQL', 'Time series', 'Model evaluation'],
    aliases: ['sentinel signal', 'sentinel signals', 'सेंटिनल सिग्नल्स'],
    concepts: 'sensor pump leakage features model evaluation training prediction signal processing industrial machine learning',
    components: [
      ['Archive intake', 'The specification defines limits for sensor archives and checks for channels, units and sampling rates.'],
      ['Feature extraction', 'The project design links derived features to the original sensor data and sampling assumptions.'],
      ['Evaluation and serving', 'Evaluation, model versions and rollout decisions have separate records in the schema.'],
    ],
    code: ['schema.sql', 'ML_EVALUATION.md'],
  },
  {
    id: 'evidenceos', name: 'EvidenceOS', area: 'AI engineering', mark: '04', color: 'violet',
    summary: 'Document retrieval and AI answers with an inspectable evidence trail.',
    problem: 'A document assistant needs to show which source supports an answer and preserve the context used to make decisions.',
    stack: ['Python', 'PostgreSQL', 'Retrieval', 'Local inference'],
    aliases: ['evidence os', 'evidence o s', 'एविडेंस ओएस'],
    concepts: 'document assistant retrieval augmented generation rag semantic search evidence provenance source attribution citations document embeddings ai grounded answers',
    components: [
      ['Document intake', 'The project design records document versions and the provenance of extracted text.'],
      ['Retrieval', 'The design keeps index versions and retrieved chunks available for an evidence review.'],
      ['Answer and confirmation', 'The specification separates attributed answers from actions that require explicit editor confirmation.'],
    ],
    code: ['scripts/project.py', 'schema.sql'],
  },
];

export const byId = Object.assign(Object.create(null), Object.fromEntries(projects.map(project => [project.id, project])));

export const earlierProjects = [
  {
    id: 'bookwise', repository: 'Book-wise-Book-recommender-system-', name: 'BookWise',
    area: 'Recommender systems', stack: ['Python', 'Flask', 'JavaScript'],
    aliases: ['bookwise', 'book wise', 'the book recommender'],
    summary: 'Book recommendations from a fictional library and synthetic reader ratings.',
    workflow: 'Choose Maps at Low Tide and select Find related. Save The Weather Room to your reading list, then reload to see it still there.',
    method: 'The published demo uses item-to-item collaborative filtering. It compares ratings from readers who rated both titles, centers ratings around each reader’s average, and discounts pairs with few shared readers.',
    limitation: 'The demo uses a fixed sample of fictional books and readers.',
    demoLabel: 'Open BookWise static demo',
    original: {
      label: 'Open the original BookWise design',
      source: 'https://github.com/Ksatyam04/Book-wise-Book-recommender-system-/blob/fd8a353927c4fd5793b6b75a9e116ff768f957ae/index.html',
    },
    status: 'verified-limited-demo', source: true,
  },
  {
    id: 'billsense', repository: 'BillSense-AI-Electricity-Bill-Analyser', name: 'BillSense',
    area: 'Electricity bill analysis', stack: ['Python', 'Flask', 'JavaScript'],
    aliases: ['billsense', 'bill sense', 'electricity bill analyser', 'electricity bill calculator'],
    summary: 'An electricity bill explorer. Compare usage scenarios and see how progressive rates, fixed charges, fuel surcharges and duties change the total.',
    workflow: 'Download and import the synthetic sample bill to see its itemized charges. You can also compare two usage levels under the same tariff.',
    method: 'The calculator applies each rate only to units inside its slab. It then adds the fixed charge, fuel surcharge and duty using integer paise.',
    limitation: 'The demo uses fictional tariffs and accepts the BillSense synthetic text format. PDF processing belongs to the separate Flask application.',
    demoLabel: 'Try the BillSense calculator',
    original: {
      label: 'Open the original BillSense dashboard',
      source: 'https://github.com/Ksatyam04/BillSense-AI-Electricity-Bill-Analyser/blob/9a8b7d145510dac10889d62a70945b8fe819beb0/templates/index.html',
    },
    status: 'verified-interactive-demo',
  },
  {
    id: 'inventory', repository: 'Office-and-Inventory-managenent-system', name: 'Office & Inventory Management',
    area: 'Inventory workflows', stack: ['Python', 'Tkinter', 'MySQL', 'JavaScript'],
    aliases: ['office & inventory management', 'office and inventory management',
      'office inventory management', 'office and inventory', 'office inventory', 'inventory management', 'stock register'],
    summary: 'A stock register for office supplies. Record a receipt or issue and watch quantities, reorder status and the movement journal update.',
    workflow: 'Select a stock item, record a receipt or issue, and reload the page to see the saved movement in the journal.',
    method: 'The demo checks quantities against available stock, updates reorder status and keeps accepted movements in browser-local storage.',
    limitation: 'The stock is fictional. Movements are saved in this browser. The original desktop application uses Tkinter and MySQL.',
    demoLabel: 'Try the inventory register',
    status: 'verified-interactive-demo',
  },
  {
    id: 'globerra', repository: 'Globerra-testing', name: 'Globerra', area: 'Frontend prototype',
    aliases: ['globerra', 'globerra testing'], stack: ['HTML', 'CSS', 'JavaScript'],
    summary: 'A public logistics frontend prototype in the owner’s GitHub account.',
    workflow: 'Open the public repository to inspect its project history.',
    method: 'The repository contains five HTML pages with frontend testing assets.',
    limitation: 'This is a source listing. Demo verification and source and asset reuse rights are under review.',
    status: 'source-only',
  },
];

export const selfProject = {
  id: 'ishu-ai', repository: 'ishu-ai', name: 'ISHU', area: 'Portfolio intelligence',
  aliases: ['ishu', 'ishu ai'], stack: ['JavaScript', 'Canvas', 'Web Speech API'],
  summary: 'A voice and text interface for exploring Satyam Kumar’s engineering portfolio.',
  workflow: 'Open the project collection, choose a project and ask a follow-up.',
  method: 'The public site ranks curated evidence in the browser and validates presentation actions against the project catalog.',
  limitation: 'Speech is browser-dependent. The public knowledge mode does not require a generative model.',
  source: true,
};
export const earlierById = Object.assign(Object.create(null),
  Object.fromEntries([...earlierProjects, selfProject].map(item => [item.id, item])));
