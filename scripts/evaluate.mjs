import { fileURLToPath } from 'node:url';
import { interpret } from '../site/intelligence.mjs';
import { loadDevelopmentCases, measure, validateCases } from '../evaluation/metrics.mjs';
import { holdoutFailure, loadExposedCorpus, runHoldout, systemFingerprint } from '../evaluation/holdout.mjs';

const print = result => console.log(JSON.stringify(result, null, 2));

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
  const { development, diagnostic } = await loadDevelopmentCases();
  validateCases(diagnostic, development.map(([input]) => input));
  const result = baseline(development);
  print({ ...result, diagnostic: { dataset: 'development-diagnostic', ...measure(diagnostic) } });
  if (result.errors.length) process.exitCode = 1;
} else if ((args[0] === '--fingerprint' && args.length === 1) || (args[0] === '--holdout' && args.length === 2)) {
  try {
    const exposedCorpus = await loadExposedCorpus(process.env.ISHU_EXPOSED_CORPUS_DIR);
    if (args[0] === '--fingerprint') {
      print({ systemSha256: await systemFingerprint(exposedCorpus) });
    } else {
      const privateRoot = fileURLToPath(new URL('../private/data/evaluation/', import.meta.url));
      const result = await runHoldout(privateRoot, args[1], exposedCorpus);
      print(result);
      if (![result.intent, result.navigation, result.recallAt5].every(metric => metric.meetsTarget)) process.exitCode = 1;
    }
  } catch (error) {
    console.error(holdoutFailure(error));
    process.exitCode = 1;
  }
} else {
  console.error('Usage: npm run evaluate -- [--fingerprint | --holdout DATASET_ID]');
  process.exitCode = 1;
}
