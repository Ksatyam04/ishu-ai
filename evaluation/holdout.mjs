import { createHash } from 'node:crypto';
import { lstat, readFile, realpath, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { conversationInputs } from './conversation-corpus.mjs';
import { loadDevelopmentCases, measure, validateCases } from './metrics.mjs';
import { earlierActionCases, invalidContextPrompt, recallBoundaryCases, scoringCases } from './scoring-fixtures.mjs';
import {
  assistantIdentityPrompts, blockedProfilePrompts, browserPrompts, browserSearchQueries, interpreterPrompts, profilePrompts,
  unsupportedPrompts,
} from './regression-prompts.mjs';
import { publicProfile } from '../site/profile.mjs';

const sha256 = data => createHash('sha256').update(data).digest('hex');
const utf8 = new TextDecoder('utf-8', { fatal: true });
const examplePage = 'site/index.html';
const retiredExampleInputs = ['Tell me about Satyam', 'Show his projects', 'Show his earlier projects'];
const regressionSources = ['scripts/browser.mjs', 'scripts/capture-workstation.mjs', 'scripts/profile-journey.mjs',
  'tests/intelligence.test.mjs', 'tests/public-profile.test.mjs'];
const exposedSources = {
  'development.jsonl': 'af64b7d795d10d20043997cfc9e4a34b5a3d81bae635c93566555f4115802438',
  'challenge_candidates_EXPOSED.jsonl': '8f148cce9847a0f874fb3476e9ae6f5debecd8b9221079a7aeda5462c7dda688',
};

export async function loadExposedCorpus(directory, sources = exposedSources) {
  if (!directory) throw new HoldoutError('Set ISHU_EXPOSED_CORPUS_DIR to the verified mission pack evaluation directory.');
  const corpus = await Promise.all(Object.entries(sources).map(async ([file, expectedDigest]) => {
    const bytes = await readInput(directory, file, 'A verified exposed corpus file is missing.');
    const digest = sha256(bytes);
    if (digest !== expectedDigest) throw new HoldoutError('An exposed corpus file does not match the verified mission pack.');
    const inputs = utf8.decode(bytes).trim().split(/\r?\n/u).flatMap(line => {
      const { turns } = JSON.parse(line);
      return turns.map(turn => turn.user_text);
    });
    return { inputs, digest: [`mission-pack/${file}`, digest] };
  }));
  return { inputs: corpus.flatMap(entry => entry.inputs), digests: corpus.map(entry => entry.digest) };
}

export async function systemFingerprint(exposedCorpus) {
  // Runtime changes can affect Unicode normalization and regular-expression matching.
  const { node, v8, icu, unicode } = process.versions;
  const runtime = { node, v8, icu, unicode, platform: process.platform, arch: process.arch };
  const files = [
    'site/intelligence.mjs', 'site/catalog.mjs', 'site/profile.mjs', 'site/project-evidence.mjs', 'site/speech.mjs',
    'site/deployments.mjs', 'site/knowledge/live-project-registry.json',
    'site/knowledge/public-profile.json', examplePage, 'scripts/evaluate.mjs',
    'evaluation/metrics.mjs', 'evaluation/holdout.mjs', 'evaluation/scoring-fixtures.mjs',
    'evaluation/regression-prompts.mjs', 'evaluation/development.json', 'evaluation/diagnostic.json',
    'site/state.mjs', 'evaluation/conversation-corpus.mjs', 'evaluation/conversations.mjs',
    ...regressionSources,
  ];
  const digests = await Promise.all(files.map(async file =>
    [file, sha256(await readFile(new URL('../' + file, import.meta.url)))]));
  return sha256(JSON.stringify({ runtime, sources: [...digests, ...exposedCorpus.digests] }));
}

class HoldoutError extends Error {}

async function readInput(directory, file, missingMessage) {
  const path = join(directory, file);
  try {
    if (!(await lstat(path)).isFile()) throw new HoldoutError('Holdout inputs must be regular files.');
    return await readFile(path);
  } catch (error) {
    if (error.code === 'ENOENT') throw new HoldoutError(missingMessage);
    throw error;
  }
}

function parseInput(data, label) {
  try {
    return JSON.parse(utf8.decode(data));
  } catch {
    throw new HoldoutError(`Invalid UTF-8 or JSON in ${label}.`);
  }
}

function checkFields(record, label, fields) {
  if (Object.keys(record).some(field => !fields.includes(field))) {
    throw new HoldoutError(`Unknown field in ${label}.`);
  }
}

async function requireUnused(path, artifact) {
  try {
    await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new HoldoutError(`This holdout already has a recorded ${artifact}.`);
}

export async function runHoldout(privateRoot, datasetId, exposedCorpus) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(datasetId)) throw new HoldoutError('Invalid holdout dataset ID.');
  const directory = join(privateRoot, datasetId);
  try {
    if (relative(directory, await realpath(directory))) throw new HoldoutError('Use the local holdout directory.');
  } catch (error) {
    if (error.code === 'ENOENT') throw new HoldoutError('Independent human holdout review is missing.');
    throw error;
  }
  const attemptPath = join(directory, 'attempt.json');
  const reportPath = join(directory, 'report.json');
  await requireUnused(reportPath, 'report');
  await requireUnused(attemptPath, 'attempt');

  const review = parseInput(await readInput(directory, 'review.json', 'Independent human holdout review is missing.'),
    'the holdout review');
  if (review?.schemaVersion !== 1 || review.datasetId !== datasetId || review.approved !== true ||
      review.independentlyLabeled !== true || typeof review.reviewer !== 'string' || !review.reviewer.trim() ||
      !/^[a-f0-9]{64}$/.test(review.datasetSha256)) {
    throw new HoldoutError('A complete independent human review is required.');
  }
  checkFields(review, 'the holdout review', [
    'schemaVersion', 'datasetId', 'reviewer', 'approved', 'independentlyLabeled', 'datasetSha256', 'systemSha256',
  ]);
  const systemSha256 = await systemFingerprint(exposedCorpus);
  if (review.systemSha256 !== systemSha256) throw new HoldoutError('The review does not match this system fingerprint.');

  const bytes = await readInput(directory, 'cases.json', 'The approved holdout cases are missing.');
  const datasetSha256 = sha256(bytes);
  if (review.datasetSha256 !== datasetSha256) throw new HoldoutError('The cases do not match the reviewed dataset digest.');
  const dataset = parseInput(bytes, 'the holdout cases');
  if (dataset?.schemaVersion !== 1 || dataset.datasetId !== datasetId) {
    throw new HoldoutError('The holdout dataset version or ID is invalid.');
  }
  checkFields(dataset, 'the holdout dataset', ['schemaVersion', 'datasetId', 'cases']);
  const { development, diagnostic } = await loadDevelopmentCases();
  const developmentInputs = [...development.map(([input]) => input), ...diagnostic.map(row => row.input)];
  const scoringInputs = [...scoringCases, ...earlierActionCases, ...recallBoundaryCases()].map(({ input }) => input);
  const regressionInputs = [...Object.values(interpreterPrompts), ...unsupportedPrompts, ...Object.values(browserPrompts),
    ...Object.values(browserSearchQueries), ...assistantIdentityPrompts, ...Object.values(profilePrompts), ...blockedProfilePrompts];
  const markup = await readFile(new URL('../' + examplePage, import.meta.url), 'utf8');
  const exampleInputs = Array.from(markup.matchAll(/\sdata-query\s*=\s*(["'])(.*?)\1/gsu), match => match[2]);
  const regressionModules = await Promise.all(regressionSources.map(file =>
    readFile(new URL('../' + file, import.meta.url), 'utf8')));
  const literalPrompts = regressionModules.flatMap(module =>
    Array.from(module.matchAll(/\b(?:ask|interpret)\(\s*(["'])([^\r\n]*?)\1/gu), match => match[2]));
  const scoredLevels = [...publicProfile.schools, { title: 'B.Tech', subjects: publicProfile.degree.coursework }];
  const scoreQuestions = scoredLevels.flatMap(level =>
    level.subjects.map(subject => `What did he score in ${subject.title} in ${level.title}?`));
  try {
    validateCases(dataset.cases, [
      ...developmentInputs, ...scoringInputs, ...regressionInputs, ...retiredExampleInputs, ...exampleInputs,
      ...literalPrompts, ...scoreQuestions, invalidContextPrompt, ...exposedCorpus.inputs,
      ...conversationInputs,
    ]);
  } catch (error) {
    throw new HoldoutError(error.message);
  }

  // Reserve before predictions. A failed scoring run still consumes this dataset.
  const report = { dataset: 'held-out', datasetId, datasetSha256, systemSha256, startedAt: new Date().toISOString() };
  try {
    await writeFile(attemptPath, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') throw new HoldoutError('This holdout already has a recorded attempt.');
    throw error;
  }
  const { errors, ...metrics } = measure(dataset.cases);
  await writeFile(reportPath, JSON.stringify({ ...report, ...metrics, errors }, null, 2) + '\n', { flag: 'wx' });
  return { ...report, ...metrics, errorCases: errors.length };
}

export function holdoutFailure(error) {
  return error instanceof HoldoutError ? error.message : 'Holdout evaluation failed while accessing local evaluation files.';
}
