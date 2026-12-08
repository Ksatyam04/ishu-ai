import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { byId, earlierById } from '../site/catalog.mjs';
import { interpret, normalize, passageIds, retrieve, safeAction } from '../site/intelligence.mjs';
import { speechPhrases } from '../site/speech.mjs';

export const targets = Object.freeze({ intent: 0.90, navigation: 0.95, recallAt5: 0.90 });
const intents = new Set(['answer', 'architecture', 'back', 'clarify', 'code', 'compare',
  'demo', 'profile', 'project', 'projects', 'unsupported']);
const caseFields = new Set(['id', 'input', 'intent', 'action', 'selectedProject', 'relevantPassages', 'comparisonIds']);
const knownPassages = new Set(passageIds);
const projectAliases = [...Object.values(byId), ...Object.values(earlierById)].flatMap(({ name, aliases }) => {
  const compactName = normalizedWords(name).replaceAll(' ', '');
  const forms = [name, name.replaceAll('&', ' and '), ...aliases, speechPhrases(name).join(' ')].map(normalizedWords);
  return forms.map(form => [form, compactName]);
});
const projectNamesByAlias = new Map(projectAliases.map(([alias, name]) => [alias.replaceAll(' ', ''), name]));
const aliasPatterns = [...new Set(projectAliases.map(([alias]) => alias))]
  .sort((left, right) => right.length - left.length)
  .map(alias => alias.replaceAll(' ', ' *'));
// Match whole aliases while allowing missing spaces inside a name or alias.
const projectAliasPattern = new RegExp(
  `(?<!\\S)(?:${aliasPatterns.join('|')})(?!\\S)`,
  'gu',
);

export async function loadDevelopmentCases() {
  const load = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
  const [development, diagnostic] = await Promise.all([load('development.json'), load('diagnostic.json')]);
  return { development, diagnostic };
}

function gcd(a, b) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

// A common denominator preserves exact per-query recall fractions at the target boundary.
let recallUnits = 1n;
for (let size = 2n; size <= BigInt(knownPassages.size); size++) {
  recallUnits = recallUnits / gcd(recallUnits, size) * size;
}

function normalizedWords(input) {
  // Split punctuation before normalizing aliases so it cannot hide an exposed phrase.
  const visibleInput = input.replace(/[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, '').normalize('NFKC');
  const words = visibleInput.match(/(?:[\p{L}\p{N}]\p{M}*)+/gu) ?? [];
  return normalize(words.join(' '));
}

function promptKey(input) {
  return normalizedWords(input).replace(projectAliasPattern, alias => projectNamesByAlias.get(alias.replaceAll(' ', '')));
}

function validAction(action) {
  if (action === null) return true;
  if (typeof action !== 'object' || ['id', 'legacyId'].some(key =>
    Object.hasOwn(action, key) && typeof action[key] !== 'string')) return false;
  const validated = safeAction(action);
  return validated !== null && isDeepStrictEqual(action, validated);
}

function validComparison(row) {
  if (row.intent !== 'compare') return !Object.hasOwn(row, 'comparisonIds');
  const ids = row.comparisonIds;
  return row.action?.type === 'projects' && Array.isArray(ids) && ids.length >= 2 &&
    new Set(ids).size === ids.length && ids.every(id => typeof id === 'string' && (byId[id] || earlierById[id]));
}

export function validateCases(cases, developmentInputs = []) {
  if (!Array.isArray(cases) || !cases.length) throw new Error('Expected a nonempty list of evaluation cases.');
  const ids = new Set();
  const prompts = new Set(developmentInputs.map(promptKey));
  let hasNavigation = false;
  let hasRelevance = false;
  for (const [index, row] of cases.entries()) {
    if (!row || typeof row.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(row.id) ||
        ids.has(row.id) || typeof row.input !== 'string' || !intents.has(row.intent) ||
        !validAction(row.action) || (Object.hasOwn(row, 'selectedProject') &&
          (typeof row.selectedProject !== 'string' || (!byId[row.selectedProject] && !earlierById[row.selectedProject])))) {
      throw new Error(`Invalid case labels at row ${index + 1}.`);
    }
    if (Object.keys(row).some(field => !caseFields.has(field))) {
      throw new Error(`Unknown case field at row ${index + 1}.`);
    }
    if (!validComparison(row)) throw new Error(`Invalid comparison labels at row ${index + 1}.`);
    const prompt = promptKey(row.input);
    if (!prompt || prompts.has(prompt)) throw new Error(`Blank or overlapping prompt at row ${index + 1}.`);
    const relevant = row.relevantPassages;
    if (relevant !== null && (!Array.isArray(relevant) || !relevant.length ||
        relevant.some(id => !knownPassages.has(id)) || new Set(relevant).size !== relevant.length)) {
      throw new Error(`Invalid passage labels at row ${index + 1}.`);
    }
    ids.add(row.id);
    prompts.add(prompt);
    hasNavigation ||= row.action !== null;
    hasRelevance ||= relevant !== null;
  }
  if (!hasNavigation || !hasRelevance) throw new Error('Include navigation and retrieval judgments.');
}

function metric(earned, cases, target, unitsPerCase = 1n) {
  const numerator = BigInt(earned);
  const denominator = BigInt(cases) * unitsPerCase;
  const targetPercent = BigInt(Math.round(target * 100));
  return {
    sum: Number(numerator) / Number(unitsPerCase),
    cases,
    rate: Number(numerator) / Number(denominator),
    target,
    meetsTarget: cases > 0 && numerator * 100n >= targetPercent * denominator,
  };
}

export function measure(cases) {
  let correctIntents = 0;
  let correctActions = 0;
  let navigationCases = 0;
  let unexpectedActions = 0;
  let retrievalCases = 0;
  let earnedRecallUnits = 0n;
  const errors = [];
  for (const row of cases) {
    const result = interpret(row.input, { project: row.selectedProject });
    const error = { id: row.id };
    if (result.intent === row.intent) correctIntents++;
    else error.intent = { expected: row.intent, actual: result.intent };

    const actionMatches = isDeepStrictEqual(result.action, row.action);
    const expectedComparison = row.comparisonIds ?? null;
    const actualComparison = result.comparisonIds ?? null;
    const comparisonMatches = isDeepStrictEqual(actualComparison, expectedComparison);
    if (row.action !== null) {
      navigationCases++;
      if (actionMatches && comparisonMatches) correctActions++;
    } else if (!actionMatches) {
      unexpectedActions++;
    }
    if (!actionMatches) error.action = { expected: row.action, actual: result.action };
    if (!comparisonMatches) error.comparison = { expected: expectedComparison, actual: actualComparison };

    if (row.relevantPassages !== null) {
      const topFive = retrieve(row.input).slice(0, 5).map(({ document }) => document.passageId);
      const missing = row.relevantPassages.filter(id => !topFive.includes(id));
      retrievalCases++;
      const hits = row.relevantPassages.length - missing.length;
      earnedRecallUnits += BigInt(hits) * (recallUnits / BigInt(row.relevantPassages.length));
      if (missing.length) error.retrieval = { expected: row.relevantPassages, topFive, missing };
    }
    if (Object.keys(error).length > 1) errors.push(error);
  }
  return {
    intent: metric(correctIntents, cases.length, targets.intent),
    navigation: metric(correctActions, navigationCases, targets.navigation),
    recallAt5: metric(earnedRecallUnits, retrievalCases, targets.recallAt5, recallUnits),
    unexpectedActions,
    errors,
  };
}
