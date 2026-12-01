import { byId } from '../site/catalog.mjs';
import { interpret, normalize, passageIds, retrieve, safeAction } from '../site/intelligence.mjs';

export const targets = Object.freeze({ intent: 0.90, navigation: 0.95, recallAt5: 0.90 });
const intents = new Set(['answer', 'architecture', 'back', 'clarify', 'code', 'compare',
  'demo', 'profile', 'project', 'projects', 'unsupported']);
const knownPassages = new Set(passageIds);

function promptKey(input) {
  return normalize(input).match(/[\p{L}\p{N}\p{M}]+/gu)?.join(' ') ?? '';
}

function validAction(action) {
  if (action === null) return true;
  if (typeof action !== 'object' || (Object.hasOwn(action, 'id') && typeof action.id !== 'string')) return false;
  const validated = safeAction(action);
  return validated !== null && Object.keys(action).length === Object.keys(validated).length &&
    Object.keys(validated).every(key => Object.hasOwn(action, key));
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
          (typeof row.selectedProject !== 'string' || !byId[row.selectedProject]))) {
      throw new Error(`Invalid case labels at row ${index + 1}.`);
    }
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

function metric(sum, cases, target) {
  const rate = sum / cases;
  return { sum, cases, rate, target, meetsTarget: rate >= target };
}

export function measure(cases) {
  let correctIntents = 0;
  let correctActions = 0;
  let navigationCases = 0;
  let unexpectedActions = 0;
  let retrievalCases = 0;
  let sumRecall = 0;
  const errors = [];
  for (const row of cases) {
    const result = interpret(row.input, { project: row.selectedProject });
    const error = { id: row.id };
    if (result.intent === row.intent) correctIntents++;
    else error.intent = { expected: row.intent, actual: result.intent };

    const actionMatches = result.action?.type === row.action?.type && result.action?.id === row.action?.id;
    if (row.action !== null) {
      navigationCases++;
      if (actionMatches) correctActions++;
    } else if (!actionMatches) {
      unexpectedActions++;
    }
    if (!actionMatches) error.action = { expected: row.action, actual: result.action };

    if (row.relevantPassages !== null) {
      const topFive = retrieve(row.input).slice(0, 5).map(({ document }) => document.passageId);
      const missing = row.relevantPassages.filter(id => !topFive.includes(id));
      retrievalCases++;
      sumRecall += (row.relevantPassages.length - missing.length) / row.relevantPassages.length;
      if (missing.length) error.retrieval = { topFive, missing };
    }
    if (Object.keys(error).length > 1) errors.push(error);
  }
  return {
    intent: metric(correctIntents, cases.length, targets.intent),
    navigation: metric(correctActions, navigationCases, targets.navigation),
    recallAt5: metric(sumRecall, retrievalCases, targets.recallAt5),
    unexpectedActions,
    errors,
  };
}
