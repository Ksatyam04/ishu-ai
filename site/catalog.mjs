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
      ['Source files', 'The CSV and XLSX readers preserve physical row identity for validation and exact decimal reconciliation.'],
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
    concepts: 'retrieval augmented generation rag semantic search evidence provenance citations document embeddings ai grounded answers',
    components: [
      ['Document intake', 'The project design records document versions and the provenance of extracted text.'],
      ['Retrieval', 'The design keeps index versions and retrieved chunks available for an evidence review.'],
      ['Answer and confirmation', 'The specification separates attributed answers from actions that require explicit editor confirmation.'],
    ],
    code: ['scripts/project.py', 'schema.sql'],
  },
];

export const byId = Object.assign(Object.create(null), Object.fromEntries(projects.map(project => [project.id, project])));
