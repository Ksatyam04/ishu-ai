import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadExposedCorpus, runHoldout, systemFingerprint } from '../evaluation/holdout.mjs';
import { measure, validateCases } from '../evaluation/metrics.mjs';
import { earlierActionCases, invalidContextPrompt, recallBoundaryCases, scoringCases } from '../evaluation/scoring-fixtures.mjs';
import { blockedProfilePrompts, browserPrompts, interpreterPrompts, profilePrompts, unsupportedPrompts } from '../evaluation/regression-prompts.mjs';

test('scoring compares full actions and counts a relevant passage at rank five but not six', () => {
  validateCases(scoringCases);
  const result = measure(scoringCases);
  assert.equal(result.navigation.cases, 1);
  assert.equal(result.navigation.sum, 0);
  assert.equal(result.navigation.meetsTarget, false);
  assert.ok(result.unexpectedActions >= 1);
  assert.equal(result.recallAt5.cases, 1);
  assert.equal(result.recallAt5.rate, 0.5);
  const error = result.errors.find(error => error.id === 'cutoff').retrieval;
  assert.deepEqual(error.missing, ['commerceiq/overview']);
  assert.deepEqual(error.expected, scoringCases[2].relevantPassages);
  assert.equal((error.expected.length - error.missing.length) / error.expected.length, result.recallAt5.rate);
});

test('macro recall at the exact target passes regardless of case order', () => {
  const rows = recallBoundaryCases();
  validateCases(rows);
  const atTarget = measure(rows).recallAt5;
  assert.equal(atTarget.rate, 0.9);
  assert.equal(atTarget.meetsTarget, true);
  assert.deepEqual(measure(rows.toReversed()).recallAt5, atTarget);
  rows[2].relevantPassages = rows[0].relevantPassages;
  assert.equal(measure(rows).recallAt5.meetsTarget, false);
});

test('case validation rejects normalized development overlap and unknown relevance labels', () => {
  assert.throws(() => validateCases(scoringCases, ['OPEN the EvidenceOS project!!!']), /overlapping prompt/);
  assert.throws(() => validateCases([{ ...scoringCases[0], relevantPassages: ['unknown/overview'] }]), /Invalid passage/);
  assert.throws(() => validateCases([{ ...scoringCases[0], action: { type: 'project', id: ['evidenceos'] } }]), /Invalid case/);
});

test('case validation rejects prompts containing only unattached combining marks', () => {
  assert.throws(() => validateCases([{ ...scoringCases[2], input: ' \u0301 \u093f ' }, ...scoringCases.slice(0, 2)]),
    /Blank or overlapping prompt at row 1/);
});

test('scoring checks the destination and contextual identity of earlier project actions', () => {
  const bookwiseAction = { type: 'earlier-project', legacyId: 'bookwise' };
  const [wrongProject] = earlierActionCases;
  const result = measure(earlierActionCases);
  assert.equal(result.navigation.sum, 1);
  assert.equal(result.navigation.cases, 2);
  assert.deepEqual(result.errors, [{ id: wrongProject.id, action: { expected: wrongProject.action, actual: bookwiseAction } }]);

  validateCases([...earlierActionCases, scoringCases[2]]);
  for (const legacyId of [['bookwise'], 'unknown']) {
    assert.throws(() => validateCases([{ ...wrongProject, action: { ...bookwiseAction, legacyId } }]), /Invalid case/);
  }
});

test('navigation scores the ordered project IDs behind a comparison action', () => {
  const contextual = { id: 'contextual-comparison', input: 'Compare it with CommerceIQ', selectedProject: 'bookwise',
    intent: 'compare', action: { type: 'projects' }, comparisonIds: ['commerceiq', 'bookwise'], relevantPassages: null };
  const inferred = { id: 'inferred-comparison', input: 'Compare the machine learning and AI projects',
    intent: 'compare', action: { type: 'projects' }, comparisonIds: ['sentinel-signals', 'evidenceos'],
    relevantPassages: ['sentinel-signals/overview'] };
  const result = measure([contextual, inferred]);
  assert.equal(result.intent.sum, 2);
  assert.equal(result.navigation.sum, 1);
  assert.equal(result.navigation.meetsTarget, false);
  assert.deepEqual(result.errors.map(({ id, comparison }) => ({ id, comparison })), [{ id: contextual.id,
    comparison: { expected: ['commerceiq', 'bookwise'], actual: ['bookwise', 'commerceiq'] } }]);

  validateCases([contextual, inferred]);
  const { comparisonIds, ...withoutIds } = contextual;
  for (const invalid of [withoutIds, { ...contextual, comparisonIds: ['bookwise', 'bookwise'] },
    { ...contextual, comparisonIds: ['bookwise', 'unknown'] },
    { ...contextual, action: null }, { ...contextual, intent: 'projects' }]) {
    assert.throws(() => validateCases([invalid, inferred]), /Invalid comparison labels at row 1/);
  }
});

test('the holdout fingerprint binds project evidence, deployment records and voice pronunciation bytes', async t => {
  const work = fileURLToPath(new URL('../test-results/', import.meta.url));
  await mkdir(work, { recursive: true });
  const checkout = await mkdtemp(join(work, '.fingerprint-'));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  await Promise.all(['evaluation', 'scripts', 'site', 'tests'].map(directory =>
    cp(new URL(`../${directory}/`, import.meta.url), join(checkout, directory), { recursive: true })));

  const evaluator = await import(pathToFileURL(join(checkout, 'evaluation', 'holdout.mjs')));
  const exposedCorpus = { digests: [] }; // The pack bytes are held constant in this regression.
  let previous = await evaluator.systemFingerprint(exposedCorpus);
  for (const file of ['site/project-evidence.mjs', 'site/deployments.mjs', 'site/knowledge/live-project-registry.json',
    'site/speech.mjs', 'site/state.mjs', 'evaluation/conversation-corpus.mjs']) {
    await writeFile(join(checkout, file), '\n ', { flag: 'a' });
    const current = await evaluator.systemFingerprint(exposedCorpus);
    assert.notEqual(current, previous, file);
    previous = current;
  }
});

test('the holdout gate requires review, rejects altered and overlapping inputs, and scores once', async t => {
  // All labels and approval fields in this test are synthetic gate fixtures.
  const datasetId = 'synthetic-gate-test';
  const work = fileURLToPath(new URL('../test-results/', import.meta.url));
  await mkdir(work, { recursive: true });
  const root = await mkdtemp(join(work, 'evaluation-'));
  const directory = join(root, datasetId);
  await mkdir(directory);
  const casesPath = join(directory, 'cases.json');
  const reviewPath = join(directory, 'review.json');
  const attemptPath = join(directory, 'attempt.json');
  const reportPath = join(directory, 'report.json');
  const developmentFile = 'development.jsonl';
  const challengeFile = 'challenge_candidates_EXPOSED.jsonl';
  const developmentPath = join(root, developmentFile);
  const challengePath = join(root, challengeFile);
  t.after(async () => {
    await Promise.all([casesPath, reviewPath, attemptPath, reportPath, developmentPath, challengePath]
      .map(file => rm(file, { force: true })));
    await rmdir(directory);
    await rmdir(root);
  });

  const fixture = { id: 'gate-report-error', input: `Bring up the OpsLedger overview for gate check ${randomUUID()}`,
    intent: 'architecture', action: { type: 'architecture', id: 'opsledger' },
    relevantPassages: ['opsledger/overview', 'sentinel-signals/archive-intake'] };
  const caseFile = row => Buffer.from('\uFEFF' + JSON.stringify({ schemaVersion: 1, datasetId, cases: [row] }));
  const cases = caseFile(fixture);
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  const developmentTurn = 'May I look at the public walkthrough for this fixture?';
  const challengeTurn = 'Can you explain the data pipeline in this fixture?';
  const transcript = (...inputs) => JSON.stringify({ turns: inputs.map(user_text => ({ user_text })) }) + '\n';
  const exposedDevelopment = transcript(developmentTurn);
  const exposedChallenge = transcript('Take me to the fixture view', challengeTurn);
  const sources = { [developmentFile]: digest(exposedDevelopment), [challengeFile]: digest(exposedChallenge) };
  const loadCorpus = () => loadExposedCorpus(root, sources);
  await writeFile(developmentPath, exposedDevelopment);
  await assert.rejects(loadCorpus, /verified exposed corpus file is missing/);
  await writeFile(challengePath, exposedChallenge + '\n');
  await assert.rejects(loadCorpus, /does not match the verified mission pack/);
  const changedCorpus = await loadExposedCorpus(root, { ...sources, [challengeFile]: digest(exposedChallenge + '\n') });
  await writeFile(challengePath, exposedChallenge);
  const exposedCorpus = await loadCorpus();
  const systemSha256 = await systemFingerprint(exposedCorpus);
  assert.notEqual(await systemFingerprint(changedCorpus), systemSha256);
  const run = () => runHoldout(root, datasetId, exposedCorpus);
  const review = { schemaVersion: 1, datasetId, reviewer: 'Synthetic gate test', approved: true,
    independentlyLabeled: true, datasetSha256: digest(cases), systemSha256 };
  const writeReview = (fields = {}) => writeFile(reviewPath, '\uFEFF' + JSON.stringify({ ...review, ...fields }));
  await assert.rejects(run, /human holdout review is missing/);

  const existingReport = JSON.stringify({ datasetId, errorCases: 3 });
  await writeFile(reportPath, existingReport);
  await assert.rejects(run, /already has a recorded report/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
  assert.equal(await readFile(reportPath, 'utf8'), existingReport);
  await rm(reportPath);

  await writeReview({ independentlyLabeled: false });
  await assert.rejects(run, /complete independent human review/);
  await writeReview({ systemSha256: '0'.repeat(64) });
  await assert.rejects(run, /system fingerprint/);
  await writeFile(casesPath, cases);
  await writeReview({ previouslyExposed: true });
  await assert.rejects(run, /Unknown field in the holdout review/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
  await assert.rejects(readFile(reportPath), { code: 'ENOENT' });

  const exposedCases = Buffer.from(JSON.stringify({ schemaVersion: 1, datasetId,
    partition: 'development_exposed', cases: [fixture] }));
  await writeFile(casesPath, exposedCases);
  await writeReview({ datasetSha256: digest(exposedCases) });
  await assert.rejects(run, /Unknown field in the holdout dataset/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
  await assert.rejects(readFile(reportPath), { code: 'ENOENT' });

  await writeReview();
  await writeFile(casesPath, cases);

  for (const field of ['node', 'unicode']) {
    const original = Object.getOwnPropertyDescriptor(process.versions, field);
    Object.defineProperty(process.versions, field, { ...original, value: 'synthetic-mismatch' });
    try {
      await assert.rejects(run, /system fingerprint/);
      await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
      await assert.rejects(readFile(reportPath), { code: 'ENOENT' });
    } finally {
      Object.defineProperty(process.versions, field, original);
    }
  }

  await writeFile(casesPath, cases.subarray(3));
  await assert.rejects(run, /reviewed dataset digest/);

  const invalidUtf8 = Buffer.from(cases);
  invalidUtf8[invalidUtf8.indexOf(fixture.input)] = 0xff;
  await writeReview({ datasetSha256: digest(invalidUtf8) });
  await writeFile(casesPath, invalidUtf8);
  await assert.rejects(run, /Invalid UTF-8 or JSON in the holdout cases/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });

  const wrongContext = caseFile({ ...fixture, input: invalidContextPrompt,
    intent: 'architecture', action: { type: 'architecture', id: 'opsledger' }, selectedProjet: 'opsledger' });
  await writeReview({ datasetSha256: digest(wrongContext) });
  await writeFile(casesPath, wrongContext);
  await assert.rejects(run, /Unknown case field at row 1/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
  await assert.rejects(readFile(reportPath), { code: 'ENOENT' });

  for (const input of ['SHOW CommerceIQ!', 'Show commerce eye q', 'Show Commerce I Q', 'Show Commerce I.Q.',
    'Open ops led jer', 'Open Sentinel Signals',
    'Compare CommerceIQ with BookWise', 'Show stock register', 'Return to the previous view',
    'How does the out.box design separate database updates from retries?',
    'How does CommerceIQ tie a rejected line back to its original spreadsheet-position?',
    scoringCases[0].input.toUpperCase() + '!', earlierActionCases[1].input, recallBoundaryCases()[0].input,
    interpreterPrompts.retryDelivery.toUpperCase(), interpreterPrompts.hindiCommerceIq.replace('क्यू', 'क्\u200Dयू'),
    interpreterPrompts.hindiCommerceIq.replace('क्यू', 'क्\u034Fयू'),
    interpreterPrompts.commerceIqAlias.replace('eye', 'e\uFE0Fye'),
    'POSTGRESQL!!!', interpreterPrompts.technicalAliases,
    'No project matches this!', 'POSTGRES RETRY!!!',
    unsupportedPrompts[0], browserPrompts.pythonProjects, 'OPEN Book-Wise!!!', 'Tell me about BillSense',
    'Show Office & Inventory Management', 'Show OfficeAndInventoryManagement', 'Show stockregister',
    'Compare CommerceIQ with the bookrecommender',
    'What is the difference between CommerceIQ and SentinelSignals?',
    'SHOW HIS PROJECTS!', 'Show his earlier projects', 'Show earlier projects',
    invalidContextPrompt.toUpperCase() + '!',
    'How does it recommend books and what are its limitations?', 'What are its recommendation limits?',
    'How about the lab?', 'Who is Satyam Kumar?', profilePrompts.schoolBoard, blockedProfilePrompts[0],
    'IN CLASS 10, HOW MANY MARKS DID SATYAM GET IN SANSKRIT!!!',
    'CAN IT IMPORT A TXT FILE!!!', 'okay show me the bill-sense project!',
    'WHAT CAN YOU HELP ME WITH!!!',
    developmentTurn.toUpperCase(), challengeTurn.replace('?', '!!!')]) {
    const overlappingCases = caseFile({ ...fixture, input });
    await writeReview({ datasetSha256: digest(overlappingCases) });
    await writeFile(casesPath, overlappingCases);
    await assert.rejects(run, /overlapping prompt/, `Expected overlap rejection for ${input}`);
    await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });
    await assert.rejects(readFile(reportPath), { code: 'ENOENT' });
  }

  await writeReview();
  await writeFile(casesPath, cases);

  const runs = await Promise.allSettled([run(), run()]);
  assert.equal(runs.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(runs.find(result => result.status === 'rejected').reason.message, /recorded (attempt|report)/);
  const summary = runs.find(result => result.status === 'fulfilled').value;
  assert.equal(summary.errorCases, 1);
  assert.equal(summary.intent.rate, 0);
  assert.equal(summary.intent.meetsTarget, false);
  assert.equal(summary.navigation.meetsTarget, false);
  assert.equal(summary.recallAt5.rate, 0.5);
  assert.equal(summary.recallAt5.meetsTarget, false);
  assert.equal(Object.hasOwn(summary, 'errors'), false);
  const saved = await readFile(reportPath, 'utf8');
  assert.deepEqual(JSON.parse(saved).errors, [{ id: fixture.id,
    intent: { expected: fixture.intent, actual: 'project' },
    action: { expected: fixture.action, actual: { type: 'project', id: 'opsledger' } },
    retrieval: { expected: fixture.relevantPassages, topFive: ['opsledger/overview'],
      missing: ['sentinel-signals/archive-intake'] },
  }]);
  assert.equal(saved.includes(fixture.input), false);
  const attempt = await readFile(attemptPath, 'utf8');
  await Promise.all([casesPath, reviewPath, reportPath].map(file => rm(file)));
  await assert.rejects(run, /recorded attempt/);
  assert.equal(await readFile(attemptPath, 'utf8'), attempt);
  await assert.rejects(readFile(reportPath), { code: 'ENOENT' });
});
