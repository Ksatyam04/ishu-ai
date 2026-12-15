import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret, normalize, rank, repoLink, safeAction, sourceLink } from '../site/intelligence.mjs';
import { speechControl } from '../site/speech.mjs';
import { createClient, classify, verifiedChecks } from '../scripts/sync.mjs';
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

test('OpsLedger availability and link questions resolve to its reviewed media panel', () => {
  const action = { type: 'demo', id: 'opsledger' };
  const otherProject = { project: 'commerceiq' };
  const currentProject = { project: 'opsledger' };
  for (const prompt of [browserPrompts.namedLiveApplication, browserPrompts.opsLedgerAvailability,
    browserPrompts.opsLedgerDeployment, browserPrompts.opsLedgerTry, browserPrompts.opsLedgerLaunch,
    browserPrompts.opsLedgerOnline, browserPrompts.opsLedgerPublicUrl]) {
    const result = interpret(prompt, otherProject);
    assert.deepEqual(result.action, action);
    assert.match(result.text, /OpsLedger has no verified public launch yet/);
  }
  for (const prompt of [browserPrompts.liveApplication, browserPrompts.liveAvailabilityFollowUp, browserPrompts.liveLink,
    browserPrompts.onlineFollowUp, browserPrompts.launchFollowUp]) {
    const result = interpret(prompt, currentProject);
    assert.deepEqual(result.action, action);
    assert.match(result.text, /OpsLedger has no verified public launch yet/);
  }
  assert.deepEqual(interpret(interpreterPrompts.liveActivity, currentProject).action, { type: 'architecture', id: 'opsledger' });
  assert.deepEqual(interpret(interpreterPrompts.launchWorker, currentProject).action, { type: 'architecture', id: 'opsledger' });
  assert.equal(interpret(browserPrompts.launchFollowUp).action, null);
});

test('OpsLedger local demo questions reach the pinned material without changing availability', () => {
  const currentProject = { project: 'opsledger' };
  for (const [prompt, context] of [
    [browserPrompts.opsLedgerWalkthrough, { project: 'commerceiq' }],
    [browserPrompts.opsLedgerLocalSetup, { project: 'commerceiq' }],
    [browserPrompts.localRunFollowUp, currentProject],
    ['How do I set up Ops Ledger locally?'],
    ['How can I start it locally?', currentProject],
    ['Can I try OpsLedger locally?'],
    ['Show me the local release evidence', currentProject],
  ]) {
    const result = interpret(prompt, context);
    assert.deepEqual(result.action, { type: 'demo', id: 'opsledger' });
    assert.match(result.text, /local walkthrough and PostgreSQL evidence/i);
  }
  assert.equal(interpret(browserPrompts.localRunFollowUp).action, null);
  assert.deepEqual(interpret('How do I run the OpsLedger worker locally?', currentProject).action,
    { type: 'architecture', id: 'opsledger' });
  assert.deepEqual(interpret('How does OpsLedger run the worker locally?', currentProject).action,
    { type: 'architecture', id: 'opsledger' });
});

test('explains test scope, trade-offs and limitations using the selected project', () => {
  const selected = { project: 'opsledger' };
  const tests = interpret('What was actually tested?', selected);
  assert.equal(tests.answerFocus, 'What was tested');
  assert.deepEqual(tests.action, { type: 'architecture', id: 'opsledger' });
  assert.match(tests.text, /exact bytes, hashes and ambiguous JSON rejection/);
  assert.match(tests.text, /local approval and replay after a lost acknowledgment/);
  const limits = interpret('What are its limitations?', { project: 'sentinel-signals' });
  assert.equal(limits.answerFocus, 'Scope and limitations');
  assert.match(limits.text, /independently evaluated held-out experiment/);
  const tradeoff = interpret('What are the trade-offs in CommerceIQ?', selected);
  assert.equal(tradeoff.answerFocus, 'Engineering trade-off');
  assert.equal(tradeoff.action.id, 'commerceiq');
  assert.match(tradeoff.text, /explicit mapping and precision rules/);
  assert.equal(interpret('What password is used in the tests?', selected).intent, 'unsupported');
  const flow = interpret('Walk me through the entire workflow', selected);
  assert.deepEqual(flow.action, { type: 'architecture', id: 'opsledger' });
  assert.match(flow.text, /stages in its published architecture.*Request gateway/);
  assert.match(flow.text, /local approval and replay after a lost acknowledgment/);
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

test('BillSense import answers follow the selected project and preserve the launch action', () => {
  const opened = interpret('Show me BillSense');
  const context = { project: opened.action?.legacyId };
  const answer = interpret('Can I upload a PDF or CSV?', context);
  assert.deepEqual(answer.action, { type: 'earlier-project', legacyId: 'billsense' });
  assert.equal(answer.intent, 'architecture');
  assert.match(answer.text, /one-row CSV up to 256 bytes\. PDFs and images are unsupported/);
  assert.doesNotMatch(interpret('Can I upload a PDF or CSV?', { project: 'bookwise' }).text, /one-row CSV/);
  assert.equal(interpret('Open its demo', context).intent, 'demo');
});

test('inventory persistence answers use the selected project and keep storage scope explicit', () => {
  const action = { type: 'earlier-project', legacyId: 'inventory' };
  const opened = interpret(browserPrompts.inventory);
  assert.deepEqual(opened.action, action);
  const context = { project: opened.action.legacyId };
  for (const prompt of [browserPrompts.inventoryPersistence, browserPrompts.inventoryOtherDevice]) {
    const answer = interpret(prompt, context);
    assert.deepEqual(answer.action, action);
    assert.equal(answer.intent, 'architecture');
    assert.match(answer.text, /survive reloads and stay with this site and browser profile/i);
    assert.equal(interpret(prompt).action, null);
  }
  assert.equal(interpret(browserPrompts.demoFollowUp, context).intent, 'demo');
  assert.deepEqual(interpret(browserPrompts.demoFollowUp, context).action, action);
});

test('the owner-excluded project has no trusted source or presentation action', () => {
  assert.equal(repoLink('globerra'), null);
  assert.equal(safeAction({ type: 'earlier-project', legacyId: 'globerra' }), null);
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

test('GitHub review queues classify candidate sources from metadata', () => {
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
