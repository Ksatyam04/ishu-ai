import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runHoldout, systemFingerprint } from '../evaluation/holdout.mjs';
import { measure, validateCases } from '../evaluation/metrics.mjs';

const fixtures = [
  { id: 'same-project-wrong-panel', input: 'Open the EvidenceOS project', intent: 'project',
    action: { type: 'architecture', id: 'evidenceos' }, relevantPassages: null },
  { id: 'no-action-expected', input: 'Show me Commerce IQ', intent: 'unsupported',
    action: null, relevantPassages: null },
  { id: 'cutoff', input: 'The public data design records evidence and database versions', intent: 'unsupported',
    action: null, relevantPassages: ['sentinel-signals/feature-extraction', 'commerceiq/overview'] },
];

test('scoring compares full actions and counts a relevant passage at rank five but not six', () => {
  validateCases(fixtures);
  const result = measure(fixtures);
  assert.equal(result.navigation.cases, 1);
  assert.equal(result.navigation.sum, 0);
  assert.equal(result.navigation.meetsTarget, false);
  assert.ok(result.unexpectedActions >= 1);
  assert.equal(result.recallAt5.cases, 1);
  assert.equal(result.recallAt5.rate, 0.5);
  assert.deepEqual(result.errors.find(error => error.id === 'cutoff').retrieval.missing, ['commerceiq/overview']);
});

test('macro recall at the exact target passes regardless of case order', () => {
  const relevant = ['evidenceos/retrieval', 'sentinel-signals/feature-extraction'];
  const rows = Array.from({ length: 10 }, (_, index) => ({
    ...fixtures[2],
    id: `recall-${index}`,
    input: `${fixtures[2].input} ${index}`,
    relevantPassages: [0, 1, 9].includes(index) ? [...relevant, 'commerceiq/overview'] : relevant,
  }));
  rows[0].action = { type: 'architecture', id: 'commerceiq' };
  validateCases(rows);
  const atTarget = measure(rows).recallAt5;
  assert.equal(atTarget.rate, 0.9);
  assert.equal(atTarget.meetsTarget, true);
  assert.deepEqual(measure(rows.toReversed()).recallAt5, atTarget);
  rows[2].relevantPassages = rows[0].relevantPassages;
  assert.equal(measure(rows).recallAt5.meetsTarget, false);
});

test('case validation rejects normalized development overlap and unknown relevance labels', () => {
  assert.throws(() => validateCases(fixtures, ['OPEN the EvidenceOS project!!!']), /overlapping prompt/);
  assert.throws(() => validateCases([{ ...fixtures[0], relevantPassages: ['unknown/overview'] }]), /Invalid passage/);
  assert.throws(() => validateCases([{ ...fixtures[0], action: { type: 'project', id: ['evidenceos'] } }]), /Invalid case/);
});

test('the holdout gate requires review, rejects altered inputs, and scores once under concurrent attempts', async t => {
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
  t.after(async () => {
    await Promise.all([casesPath, reviewPath, attemptPath, reportPath].map(file => rm(file, { force: true })));
    await rmdir(directory);
    await rmdir(root);
  });

  const run = () => runHoldout(root, datasetId, []);
  const cases = Buffer.from('\uFEFF' + JSON.stringify({ schemaVersion: 1, datasetId, cases: fixtures }));
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  const review = { schemaVersion: 1, datasetId, reviewer: 'Synthetic gate test', approved: true,
    independentlyLabeled: true, datasetSha256: digest(cases), systemSha256: await systemFingerprint() };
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
  await writeReview();
  await writeFile(casesPath, cases.subarray(3));
  await assert.rejects(run, /reviewed dataset digest/);

  const invalidUtf8 = Buffer.from(cases);
  invalidUtf8[invalidUtf8.indexOf(fixtures[0].input)] = 0xff;
  await writeReview({ datasetSha256: digest(invalidUtf8) });
  await writeFile(casesPath, invalidUtf8);
  await assert.rejects(run, /Invalid UTF-8 or JSON in the holdout cases/);
  await assert.rejects(readFile(attemptPath), { code: 'ENOENT' });

  await writeReview();
  await writeFile(casesPath, cases);

  const runs = await Promise.allSettled([run(), run()]);
  assert.equal(runs.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(runs.find(result => result.status === 'rejected').reason.message, /recorded (attempt|report)/);
  const summary = runs.find(result => result.status === 'fulfilled').value;
  assert.equal(summary.errorCases, 3);
  assert.equal(Object.hasOwn(summary, 'errors'), false);
  const saved = await readFile(reportPath, 'utf8');
  assert.equal(JSON.parse(saved).errors.length, summary.errorCases);
  assert.equal(fixtures.some(row => saved.includes(row.input)), false);
  const attempt = await readFile(attemptPath, 'utf8');
  await Promise.all([casesPath, reviewPath, reportPath].map(file => rm(file)));
  await assert.rejects(run, /recorded attempt/);
  assert.equal(await readFile(attemptPath, 'utf8'), attempt);
  await assert.rejects(readFile(reportPath), { code: 'ENOENT' });
});
