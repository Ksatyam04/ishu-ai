import { readFile } from 'node:fs/promises';
import { interpret } from '../site/intelligence.mjs';

const cases = JSON.parse(await readFile(new URL('../evaluation/development.json', import.meta.url), 'utf8'));
const errors = [];
let matchedIntents = 0, navigation = 0, matchedNavigation = 0;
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
console.log(JSON.stringify({ dataset: 'development', cases: cases.length, matchedIntents, navigation, matchedNavigation, errors }, null, 2));
if (errors.length) process.exitCode = 1;
