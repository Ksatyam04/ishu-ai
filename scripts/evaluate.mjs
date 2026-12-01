import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { interpret } from '../site/intelligence.mjs';
import { measure, validateCases } from '../evaluation/metrics.mjs';
import { holdoutFailure, runHoldout, systemFingerprint } from '../evaluation/holdout.mjs';

const print = result => console.log(JSON.stringify(result, null, 2));
const load = async name => JSON.parse(await readFile(new URL(`../evaluation/${name}`, import.meta.url), 'utf8'));

function baseline(cases) {
  const errors = [];
  let matchedIntents = 0;
  let navigation = 0;
  let matchedNavigation = 0;
  for (const [input, expected, destination, selected] of cases) {
    const result = interpret(input, { project: selected });
    if (result.intent === expected) matchedIntents++;
    if (destination) {
      navigation++;
      if (result.action?.id === destination) matchedNavigation++;
    }
    if (result.intent !== expected || (destination && result.action?.id !== destination)) {
      errors.push({ input, expected, destination, actual: result.intent, actualDestination: result.action?.id });
    }
  }
  return { dataset: 'development', cases: cases.length, matchedIntents, navigation, matchedNavigation, errors };
}

const args = process.argv.slice(2);
if (!args.length) {
  const development = await load('development.json');
  const diagnostic = await load('diagnostic.json');
  validateCases(diagnostic, development.map(([input]) => input));
  const result = baseline(development);
  print({ ...result, diagnostic: { dataset: 'development-diagnostic', ...measure(diagnostic) } });
  if (result.errors.length) process.exitCode = 1;
} else if (args[0] === '--fingerprint' && args.length === 1) {
  print({ systemSha256: await systemFingerprint() });
} else if (args[0] === '--holdout' && args.length === 2) {
  const development = await load('development.json');
  const diagnostic = await load('diagnostic.json');
  const inputs = [...development.map(([input]) => input), ...diagnostic.map(row => row.input)];
  try {
    const result = await runHoldout(fileURLToPath(new URL('../private/data/evaluation/', import.meta.url)), args[1], inputs);
    print(result);
    if (![result.intent, result.navigation, result.recallAt5].every(metric => metric.meetsTarget)) process.exitCode = 1;
  } catch (error) {
    console.error(holdoutFailure(error));
    process.exitCode = 1;
  }
} else {
  console.error('Usage: npm run evaluate -- [--fingerprint | --holdout DATASET_ID]');
  process.exitCode = 1;
}
