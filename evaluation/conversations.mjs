import { isDeepStrictEqual } from 'node:util';
import { byId, earlierById } from '../site/catalog.mjs';
import { repoLink } from '../site/intelligence.mjs';
import { publicProfile } from '../site/profile.mjs';
import { caseStudies } from '../site/project-evidence.mjs';
import { speechControl } from '../site/speech.mjs';
import { createConversation, validateScene } from '../site/state.mjs';
import { questions, scenarios, slices } from './conversation-corpus.mjs';

const projectIds = [...Object.keys(byId), ...Object.keys(earlierById)];
const projectSources = new Map(projectIds.map(id => [repoLink(id), 'project/' + id]));
for (const [id, { commit, code }] of Object.entries(caseStudies)) {
  projectSources.set(repoLink(id) + '/blob/' + commit + '/' + code, 'project/' + id);
}
const profileSources = new Map(Object.entries(publicProfile.sources)
  .map(([id, { label }]) => [label, 'profile/' + id]));
const knownSources = new Set([...projectSources.values(), ...profileSources.values()]);
const intents = new Set(['answer', 'architecture', 'back', 'clarify', 'code', 'compare',
  'demo', 'profile', 'project', 'projects', 'unsupported']);
const modes = new Set(['text', 'voice', 'voice-error']);
const routes = ['action', 'view'];
const owns = (object, key) => Object.hasOwn(object, key);

function validateCorpus() {
  const ids = new Set();
  const prompts = new Set();
  const sequences = new Set();
  for (const item of [...questions, ...scenarios]) {
    if (!/^[a-z0-9-]+$/u.test(item.id) || ids.has(item.id) || !slices.includes(item.slice)) {
      throw new Error('Invalid conversation fixture ID or slice: ' + item.id);
    }
    ids.add(item.id);
    const turns = item.turns ?? [item];
    if (item.turns && (turns.length < 3 || turns.length > 18)) throw new Error('Invalid scenario length: ' + item.id);
    for (const row of turns) {
      const input = row.input?.normalize('NFKC').trim().toLowerCase();
      const validRoute = key => !owns(row, key) || row[key] === null || isDeepStrictEqual(row[key], validateScene(row[key]));
      if (!input || input.length > 480 || !modes.has(row.mode) ||
          (row.mode === 'voice-error' ? row.intent !== null || row.action !== null : !intents.has(row.intent)) ||
          (row.mode !== 'text' && !['en-IN', 'hi-IN'].includes(row.locale)) ||
          !routes.every(validRoute) || !owns(row, 'action') ||
          !Array.isArray(row.sources) || row.sources.some(id => !knownSources.has(id)) ||
          new Set(row.sources).size !== row.sources.length ||
          !Array.isArray(row.includes) || row.includes.some(part => typeof part !== 'string' || !part.trim()) ||
          (owns(row, 'selected') && row.selected !== null && !projectIds.includes(row.selected)) ||
          (row.profileIncludes !== undefined && (row.view?.type !== 'profile' ||
            typeof row.profileIncludes !== 'string' || !row.profileIncludes.trim()))) {
        throw new Error('Invalid turn specification: ' + item.id);
      }
      if (!item.turns) {
        const key = input.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
        if (prompts.has(key)) throw new Error('Duplicate standalone question: ' + item.id);
        prompts.add(key);
      }
    }
    if (item.turns) {
      const sequence = JSON.stringify(turns.map(({ input, mode }) => [input, mode]));
      if (sequences.has(sequence)) throw new Error('Duplicate scenario: ' + item.id);
      sequences.add(sequence);
    }
  }
  if (prompts.size < 500 || sequences.size < 100 ||
      slices.some(slice => questions.filter(item => item.slice === slice).length < 25 ||
        scenarios.filter(item => item.slice === slice).length < 3)) {
    throw new Error('Conversation corpus is below its coverage floor.');
  }
}

// One in-memory provider instance per utterance. The production adapter owns submission and error handling.
function speechTurn(conversation, turn) {
  let active;
  let result;
  let notice = '';
  let submissions = 0;
  class Recognition {
    start() { active = this; this.onstart(); }
  }
  const control = speechControl({ SpeechRecognition: Recognition }, {
    state() {}, transcript() {},
    notice(text) { notice = text; },
    submit(input) { submissions++; result = conversation.submit(input); },
  });
  control.listen(turn.locale);
  if (turn.mode === 'voice-error') active.onerror({ error: 'not-allowed' });
  else {
    active.onspeechstart();
    const interim = Object.assign([{ transcript: turn.input }], { isFinal: false });
    active.onresult({ resultIndex: 0, results: [interim] });
    const final = Object.assign([{ transcript: turn.input }], { isFinal: true });
    active.onresult({ resultIndex: 0, results: [final] });
  }
  active.onend();
  return { result, notice, submissions };
}

function observedEvidence(result) {
  const cited = (result?.citations ?? []).map(({ label, url }) => {
    return { id: projectSources.get(url) ?? null, label, url };
  });
  return [...(result?.evidence ?? []).map(({ label }) => ({ id: profileSources.get(label) ?? null, label })), ...cited];
}

function observe(conversation, row) {
  const voice = row.mode === 'text' ? null : speechTurn(conversation, row);
  const result = voice ? voice.result : conversation.submit(row.input);
  return {
    intent: result?.intent ?? null,
    evidence: observedEvidence(result),
    text: result?.text ?? voice?.notice ?? '',
    action: result?.action ?? null,
    view: conversation.view,
    selected: conversation.selected ?? null,
    ...(conversation.view.type === 'profile' && { profileText: conversation.profileResponse?.text ?? '' }),
    ...(voice && { submissions: voice.submissions }),
  };
}

function score(row, actual) {
  const failures = [];
  const evidenceIds = [...new Set(actual.evidence.map(({ id }) => id))];
  if (actual.intent !== row.intent) failures.push('intent');
  if (!isDeepStrictEqual(new Set(evidenceIds), new Set(row.sources))) failures.push('evidence');
  if (!actual.text.trim() || row.includes.some(part => !actual.text.toLowerCase().includes(part.toLowerCase()))) {
    failures.push('text');
  }
  if (!isDeepStrictEqual(actual.action, row.action)) failures.push('action');
  if (owns(row, 'view') && !isDeepStrictEqual(actual.view, row.view)) failures.push('view');
  if (owns(row, 'selected') && actual.selected !== row.selected) failures.push('selected');
  if (row.profileIncludes && !actual.profileText?.includes(row.profileIncludes)) failures.push('profile-view-text');
  if (row.mode !== 'text' && actual.submissions !== Number(row.mode === 'voice')) failures.push('voice-submission');
  return failures;
}

export function evaluateConversations() {
  validateCorpus();
  const failures = [];
  const counts = Object.fromEntries(slices.map(slice => [slice, {
    questions: 0, passedQuestions: 0, scenarios: 0, passedScenarios: 0, scenarioTurns: 0, failedTurns: 0,
  }]));
  for (const item of [...questions, ...scenarios]) {
    const conversation = createConversation();
    const slice = counts[item.slice];
    const multiTurn = Boolean(item.turns);
    const turns = item.turns ?? [item];
    let passed = true;
    for (const [index, row] of turns.entries()) {
      const actual = observe(conversation, row);
      const checks = score(row, actual);
      if (checks.length) {
        passed = false;
        slice.failedTurns++;
        const { input, mode, intent, sources, includes, action, view, selected, profileIncludes } = row;
        failures.push({ id: item.id, turn: index + 1, slice: item.slice, mode, input, checks,
          expected: { intent, sources, includes, action, view, selected, profileIncludes }, actual });
      }
    }
    if (multiTurn) {
      slice.scenarios++;
      slice.passedScenarios += Number(passed);
      slice.scenarioTurns += turns.length;
    } else {
      slice.questions++;
      slice.passedQuestions += Number(passed);
    }
  }
  return {
    dataset: 'conversation-development-exposed', schemaVersion: 1,
    questions: questions.length, scenarios: scenarios.length,
    scenarioTurns: Object.values(counts).reduce((total, slice) => total + slice.scenarioTurns, 0),
    failedTurns: failures.length,
    slices: counts, failures,
  };
}

