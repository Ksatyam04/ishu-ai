import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { scenarios } from '../evaluation/conversation-corpus.mjs';
import { createBenchmarkMode, scoreBenchmarkCase } from '../evaluation/retrieval-benchmark.mjs';
import { loadDevelopmentCases, validateCases } from '../evaluation/metrics.mjs';
import { createConversation } from '../site/state.mjs';
import { openModel, prepareModels, verifyModels } from './retrieval-models.mjs';

const modes = ['bm25', 'semantic', 'semantic-generative'];
const rounds = 5;
const script = fileURLToPath(import.meta.url);
const roundMs = value => Number(value.toFixed(3));
const scenarioIds = [
  'restore-school-after-project', 'restore-employment-after-project',
  'restore-focus-commerceiq-opsledger', 'restore-focus-opsledger-evidenceos',
  'restore-focus-sentinel-signals-commerceiq', 'restore-focus-evidenceos-bookwise',
  'restore-focus-commerceiq-billsense', 'restore-focus-opsledger-inventory',
  'compare-context-bookwise-evidenceos', 'compare-context-commerceiq-sentinel-signals',
];
const benchmarkScenarios = scenarioIds.map(id => {
  const scenario = scenarios.find(item => item.id === id);
  assert.ok(scenario?.turns.every(row => row.mode === 'text'), `Missing text scenario ${id}.`);
  return scenario;
});

function latency(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = p => roundMs(sorted[Math.ceil(p * sorted.length) - 1]);
  return { samples: samples.length, p50Ms: at(0.50), p95Ms: at(0.95) };
}

async function measureMode(mode) {
  const { diagnostic: cases, development } = await loadDevelopmentCases();
  validateCases(cases, development.map(([input]) => input));
  const start = performance.now();
  const embed = mode === 'bm25' ? null : await openModel('semantic');
  const generate = mode === 'semantic-generative' ? await openModel('generative') : null;
  const run = await createBenchmarkMode(embed, generate);
  const setupMs = roundMs(performance.now() - start);
  const warmup = performance.now();
  await run(cases.find(row => row.intent === 'architecture' && row.relevantPassages));
  const firstArchitectureMs = roundMs(performance.now() - warmup);
  const all = [];
  const architecture = [];
  let firstScores;
  for (let round = 0; round < rounds; round++) {
    const scores = [];
    async function measure(row, conversation) {
      const start = performance.now();
      const observation = await run(row, conversation?.submit(row.input));
      const elapsed = performance.now() - start;
      all.push(elapsed);
      if (row.intent === 'architecture') architecture.push(elapsed);
      scores.push(scoreBenchmarkCase(row, observation, conversation));
    }
    for (const row of cases) await measure(row);
    for (const { id, turns } of benchmarkScenarios) {
      const conversation = createConversation();
      for (const [index, row] of turns.entries()) await measure({ ...row, id: `${id}/${index + 1}` }, conversation);
    }
    if (firstScores) assert.deepEqual(scores, firstScores, 'Benchmark predictions changed across identical passes.');
    else firstScores = scores;
  }
  const peakRssKiB = process.resourceUsage().maxRSS;
  const currentRssKiB = process.memoryUsage.rss() / 1024;
  await generate?.dispose();
  await embed?.dispose();
  return { diagnosticCases: cases.length, setupMs, firstArchitectureMs, peakRssKiB, currentRssKiB, latency: latency(all),
    architectureLatency: latency(architecture), scores: firstScores };
}

function runIsolated(mode) {
  const child = fork(script, ['--worker', mode], { silent: true, execArgv: [] });
  // Native inference libraries can emit verbose local diagnostics. Keep the public summary bounded.
  child.stdout.resume();
  child.stderr.resume();
  return new Promise((resolve, reject) => {
    let result;
    child.on('message', message => { result = message; });
    child.on('error', reject);
    child.on('exit', code => {
      if (code === 0 && result?.scores) resolve(result);
      else reject(new Error(`${mode} evaluation failed (${result?.error ?? `exit ${code}`}).`));
    });
  });
}

function summarize(measurement, baseline, modelDownloadBytes) {
  const { scores, diagnosticCases, ...resources } = measurement;
  const recall = scores.filter(row => row.recallAt5 !== null);
  const facts = scores.filter(row => row.relevantFact !== null);
  const navigation = scores.filter(row => row.actualAction !== null && row.action).length;
  const regressions = { facts: [], actions: [], recallAt5: [] };
  const improvements = { facts: [], recallAt5: [] };
  for (const [index, score] of scores.entries()) {
    const prior = baseline.scores[index];
    if (prior.relevantFact && !score.relevantFact) {
      regressions.facts.push({ id: score.id, baselinePassage: prior.selected, selectedPassage: score.selected });
    }
    if (prior.relevantFact === false && score.relevantFact) improvements.facts.push(score.id);
    if (!isDeepStrictEqual([score.actualAction, score.comparisonIds], [prior.actualAction, prior.comparisonIds])) {
      regressions.actions.push(score.id);
    }
    if (score.recallAt5 < prior.recallAt5) regressions.recallAt5.push(score.id);
    if (score.recallAt5 > prior.recallAt5) improvements.recallAt5.push(score.id);
  }
  return { ...resources, modelDownloadBytes,
    intentMatches: scores.filter(row => row.intent).length, navigationMatches: navigation,
    actionMismatches: scores.filter(row => !row.action).map(row => row.id),
    contextMismatches: scores.filter(row => !row.state).map(row => row.id),
    meanRecallAt5: recall.reduce((sum, row) => sum + row.recallAt5, 0) / recall.length,
    recallCases: recall.length, relevantFacts: facts.filter(row => row.relevantFact).length, factCases: facts.length,
    generatedSelections: scores.filter(row => row.generation === 'selected').length,
    invalidGenerationChoices: scores.filter(row => row.generation === 'invalid-choice').map(row => row.id),
    regressions, improvements };
}

async function main(args) {
  if (args[0] === '--worker' && args.length === 2 && modes.includes(args[1]) && process.send) {
    try {
      process.send(await measureMode(args[1]));
    } catch (error) {
      process.send({ error: error.code ?? error.name });
      process.exitCode = 1;
    } finally {
      process.disconnect();
    }
    return;
  }
  if (args.length === 1 && args[0] === '--prepare') {
    console.log(JSON.stringify({ verifiedModelBytes: await prepareModels() }, null, 2));
    return;
  }
  if (args.length) throw new Error('Usage: node scripts/benchmark-retrieval.mjs [--prepare]');
  const bytes = await verifyModels(['semantic', 'generative']);
  const baseline = await runIsolated('bm25');
  const semantic = await runIsolated('semantic');
  const generative = await runIsolated('semantic-generative');
  assert.ok(generative.scores.some(row => row.generation === 'selected'), 'No valid generative choices were observed.');
  console.log(JSON.stringify({
    dataset: 'exposed-development', diagnosticCases: baseline.diagnosticCases, scenarios: benchmarkScenarios.length,
    scenarioTurns: baseline.scores.length - baseline.diagnosticCases, rounds,
    runtime: { node: process.versions.node, os: process.platform, arch: process.arch, cpu: cpus()[0]?.model },
    modes: {
      bm25: summarize(baseline, baseline, 0),
      semantic: summarize(semantic, baseline, bytes.semantic),
      'semantic-generative': {
        ...summarize(generative, baseline, bytes.semantic + bytes.generative),
        changedSelectionsVsSemantic: generative.scores.filter((row, index) =>
          row.selected !== semantic.scores[index].selected).map(row => row.id),
      },
    },
  }, null, 2));
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
