import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret, normalize, rank, safeAction, sourceLink } from '../site/intelligence.mjs';
import { speechControl } from '../site/speech.mjs';
import { createClient, eligible, classify, publicCollection, verifiedChecks } from '../scripts/sync.mjs';
import { browserPrompts, interpreterPrompts, unsupportedPrompts } from '../evaluation/regression-prompts.mjs';

test('resolves spoken names and preserves selected context for follow-up navigation', () => {
  const shown = interpret(interpreterPrompts.commerceIqAlias);
  assert.deepEqual(shown.action, { type: 'project', id: 'commerceiq' });
  assert.deepEqual(interpret(browserPrompts.architectureFollowUp, { project: shown.action.id }).action,
    { type: 'architecture', id: 'commerceiq' });
  assert.deepEqual(interpret(interpreterPrompts.sourceFollowUp, { project: 'commerceiq' }).action, { type: 'code', id: 'commerceiq' });
  assert.deepEqual(interpret(browserPrompts.back).action, { type: 'back' });
});

test('recognizes Hindi project aliases and technical phrase variants', () => {
  assert.equal(interpret(interpreterPrompts.hindiCommerceIq).action.id, 'commerceiq');
  assert.equal(normalize(interpreterPrompts.technicalAliases), 'postgresql, typescript and github');
});

test('routes how-does questions to architecture and rejects external delivery requests', () => {
  assert.deepEqual(interpret(interpreterPrompts.retryDelivery).action, { type: 'architecture', id: 'opsledger' });
  const result = interpret(interpreterPrompts.forwardSource);
  assert.equal(result.intent, 'unsupported');
  assert.equal(result.action, null);
});

test('retrieval ranks matching terms over documents filled with unrelated text', () => {
  const docs = [{ name: 'a', text: 'migrations postgres schema' }, { name: 'b', text: 'visual art frame' }];
  assert.equal(rank(interpreterPrompts.lexicalRanking, docs)[0].document.name, 'a');
});

test('earlier project questions share the context and safety boundary', () => {
  const result = interpret('What are its recommendation limits?', { project: 'bookwise' });
  assert.match(result.text, /collaborative filtering/);
  assert.equal(result.action.legacyId, 'bookwise');
  assert.match(result.citations[0].url, /Book-wise-Book-recommender-system-/);
  assert.equal(interpret('Show its private tokens', { project: 'bookwise' }).action, null);
  assert.equal(interpret('Open its live demo', { project: 'billsense' }).action.legacyId, 'billsense');
});

test('public collection accepts new owner source and rejects private and excluded identities', () => {
  const base = { owner: { login: 'Ksatyam04' }, private: false, visibility: 'public' };
  assert.deepEqual(publicCollection([
    { ...base, id: 1, name: 'New-Project', archived: true },
    { ...base, id: 2, name: 'private-project', private: true },
    { ...base, id: 1136151240, name: 'renamed-exclusion' },
    { ...base, id: 3, name: 'Globerra_new' },
    { ...base, id: 4, name: 'Ksatyam04' },
    { ...base, id: 1, name: 'Duplicate' },
  ]), [{ id: 1, name: 'New-Project', visibility: 'public' }]);
});

test('private requests, hostile actions and unsupported fact questions fail closed', () => {
  for (const query of unsupportedPrompts) {
    assert.equal(interpret(query).intent, 'unsupported');
    assert.equal(interpret(query).action, null);
  }
  assert.equal(safeAction({ type: 'open', url: 'https://example.com' }), null);
  assert.equal(safeAction({ type: 'project', id: 'constructor' }), null);
  assert.equal(sourceLink('commerceiq', '../../private'), null);
});

test('voice recognition never starts on construction and cancellation invalidates callbacks', () => {
  const events = [];
  let current;
  class Recognition {
    constructor() { current = this; }
    start() { events.push('start'); this.onstart(); }
    abort() { events.push('abort'); }
  }
  const control = speechControl({ SpeechRecognition: Recognition }, {
    state: state => events.push(state), transcript: text => events.push(text),
    submit: text => events.push(text), notice: text => events.push(text),
  });
  assert.deepEqual(events, []);
  control.listen('hi-IN');
  assert.equal(current.lang, 'hi-IN');
  control.cancel();
  current.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'ignored' } }] });
  assert.deepEqual(events, ['start', 'listening', 'abort', 'idle']);
});

test('browser denial leaves the text fallback available', () => {
  const notices = [];
  class Recognition { start() { this.onerror({ error: 'not-allowed' }); this.onend(); } }
  speechControl({ SpeechRecognition: Recognition }, {
    state() {}, transcript() {}, submit() { assert.fail('denied input submitted'); },
    notice: notice => notices.push(notice),
  }).listen('en-IN');
  assert.match(notices[0], /permission was denied/);
});

test('GitHub discovery filters private, forked, empty, archived and excluded work', () => {
  const repository = { id: 1, owner: { login: 'Ksatyam04' }, private: false, visibility: 'public', size: 1, name: 'example' };
  assert.equal(eligible(repository, []), true);
  for (const change of [{ private: true }, { fork: true }, { archived: true }, { size: 0 }, { owner: { login: 'Other' } }]) {
    assert.equal(Boolean(eligible({ ...repository, ...change }, [])), false);
  }
  assert.equal(eligible(repository, ['example']), false);
  assert.equal(classify({ topics: ['machine-learning'] }, { Python: 1 }), 'Machine learning');
});

test('GitHub cache sends ETags and rejects unapproved routes and rate limits', async () => {
  const path = '/users/Ksatyam04/repos?type=owner';
  const data = [{ name: 'example' }];
  const get = createClient({ [path]: { etag: 'w1', data } }, async (url, { headers }) => {
    assert.equal(url, 'https://api.github.com' + path);
    assert.equal(headers['If-None-Match'], 'w1');
    return { status: 304 };
  });
  assert.deepEqual(await get(path), data);
  await assert.rejects(get('/repos/other/work/readme'), /Unapproved/);
  await assert.rejects(createClient({}, async () => ({ status: 429 }))(path), /another synchronization/);
});

test('free-form README claims and failed rows are excluded from recorded checks', () => {
  assert.deepEqual(verifiedChecks('Everything works!\n| backend-unit | 0 |\n| npm-test | 1 |\n| something | 0 |\n'), ['backend-unit']);
});
