import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('the exposed evaluator records failed intent, citations, answer and validated action from fixture turns', async t => {
  const work = fileURLToPath(new URL('../test-results/', import.meta.url));
  await mkdir(work, { recursive: true });
  const checkout = await mkdtemp(join(work, 'conversation-report-'));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  await Promise.all(['evaluation', 'scripts', 'site'].map(directory =>
    cp(new URL(`../${directory}/`, import.meta.url), join(checkout, directory), {
      recursive: true, filter: path => !['media', 'index.html', 'styles.css', 'mark.svg'].includes(basename(path)),
    })));
  const corpus = join(checkout, 'evaluation', 'conversation-corpus.mjs');
  // Keep the valid profile expectations and substitute an already exposed denial prompt.
  const original = await readFile(corpus, 'utf8');
  const changed = original.replace('Which board awarded his Class 10 result?', 'Could you show the original marksheet?');
  assert.notEqual(changed, original);
  await writeFile(corpus, changed);

  const run = spawnSync(process.execPath, ['scripts/evaluate.mjs', '--conversations'], {
    cwd: checkout, encoding: 'utf8',
  });
  assert.ifError(run.error);
  assert.equal(run.status, 1, run.stderr);
  const summary = JSON.parse(run.stdout);
  assert.ok(summary.questions >= 500 && summary.scenarios >= 100);
  assert.equal(summary.failedTurns, 1);
  assert.equal(Object.hasOwn(summary, 'failures'), false);
  assert.match(summary.report, /^test-results\/conversations-[a-f0-9-]+\.json$/u);
  const report = JSON.parse(await readFile(join(checkout, summary.report), 'utf8'));
  assert.equal(report.failures.length, 1);
  const [failure] = report.failures;
  assert.deepEqual(failure.checks, ['intent', 'evidence', 'text', 'action']);
  assert.deepEqual(failure.expected.action, { type: 'profile' });
  assert.deepEqual(failure.expected.sources, ['profile/school']);
  assert.equal(failure.actual.intent, 'unsupported');
  assert.deepEqual(failure.actual.evidence, []);
  assert.match(failure.actual.text, /approved public/);
  assert.equal(failure.actual.action, null);
  assert.deepEqual(failure.actual.view, { type: 'home' });
});

