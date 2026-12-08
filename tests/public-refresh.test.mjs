import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { owner, projects } from '../site/catalog.mjs';

const candidate = 'Earlier-Sample';
const host = 'https://api.github.com';
const listing = '/users/' + owner + '/repos?type=owner&per_page=100&page=1';
const commit = 'a'.repeat(40);
const tree = 'b'.repeat(40);
const pushed = '2025-06-12T12:00:00Z';
const rawMarker = 'synthetic-unreviewed-document';
const privateName = 'Synthetic-Private-Repository';
const route = name => '/repos/' + owner + '/' + name;

const preload = `
import { appendFileSync, readFileSync } from 'node:fs';
const { replies, failure } = JSON.parse(readFileSync('replies.json', 'utf8'));
globalThis.fetch = async (url, { headers }) => {
  const path = url.slice(${host.length});
  const reply = Object.hasOwn(replies, path) ? replies[path] : null;
  const etag = headers['If-None-Match'] ?? null;
  appendFileSync('requests.jsonl', JSON.stringify({ path, etag }) + '\\n');
  if (!url.startsWith(${JSON.stringify(host + '/')}) || !reply) return new Response(null, { status: 400 });
  if (failure?.path === path) {
    if (failure.status === 'network') throw new Error('synthetic-transport-detail');
    if (failure.status === 'truncated') return Response.json({ tree: [], truncated: true });
    return new Response(null, { status: failure.status });
  }
  if (reply.etag === etag) return new Response(null, { status: 304 });
  return Response.json(reply.data, { headers: { etag: reply.etag } });
};
`;

async function fixture(t) {
  const cache = fileURLToPath(new URL('../.cache/', import.meta.url));
  await mkdir(cache, { recursive: true });
  const root = await mkdtemp(join(cache, 'ishu-refresh-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const write = (name, data) => writeFile(join(root, name), JSON.stringify(data));
  const read = name => readFile(join(root, name), 'utf8');
  const load = async name => JSON.parse(await read(name));
  const paths = {
    output: 'site/knowledge/snapshot.json',
    cache: '.cache/github.json',
    review: '.cache/review.json',
  };
  for (const directory of ['scripts', 'site/knowledge', '.cache']) {
    await mkdir(join(root, directory), { recursive: true });
  }
  for (const path of ['scripts/sync.mjs', 'site/catalog.mjs', 'package.json']) {
    await writeFile(join(root, path), await readFile(new URL('../' + path, import.meta.url)));
  }
  await writeFile(join(root, 'fetch-fixture.mjs'), preload);

  const config = { approved: [...projects.map(project => project.id), candidate], earlier: [], excluded: [] };
  const rows = [...config.approved, privateName].map((name, index) => ({
    id: index + 1, name, owner: { login: owner }, private: name === privateName,
    visibility: name === privateName ? 'private' : 'public', size: 42,
    default_branch: 'main', language: 'JavaScript', topics: [], pushed_at: pushed,
    description: rawMarker,
  }));
  const replies = {};
  const add = (path, data) => { replies[path] = { etag: '"fixture-' + Object.keys(replies).length + '"', data }; };
  add(listing, rows);
  for (const name of config.approved) {
    const prefix = route(name);
    add(prefix + '/commits/main', { sha: commit, commit: { tree: { sha: tree }, message: rawMarker } });
    add(prefix + '/languages', { JavaScript: 512 });
    if (name === candidate) continue;
    add(prefix + '/git/trees/' + tree + '?recursive=1', {
      truncated: false,
      tree: ['docs/architecture.md', 'docs/test-results.md', rawMarker].map(path => ({ type: 'blob', path })),
    });
    const encoded = text => ({ size: text.length, encoding: 'base64', content: Buffer.from(text).toString('base64') });
    add(prefix + '/contents/docs/test-results.md?ref=' + commit, encoded('| npm-test | 0 |\n| npm-build | 1 |'));
    add(prefix + '/readme?ref=' + commit, encoded(rawMarker));
    add(prefix + '/actions/runs?head_sha=' + commit + '&per_page=10',
      { workflow_runs: [{ head_sha: commit, conclusion: 'success', display_title: rawMarker }] });
    add(prefix + '/releases/latest', { published_at: pushed, body: rawMarker });
  }

  await write('approval.json', config);
  return {
    write, read, load, paths, config, replies,
    async run(failure, { manual = false, workflowEvent } = {}) {
      await write('replies.json', { replies, failure });
      await writeFile(join(root, 'requests.jsonl'), '');
      const env = { ...process.env, GH_TOKEN: '', NODE_OPTIONS: '--import=./fetch-fixture.mjs' };
      const options = { cwd: root, env, encoding: 'utf8', timeout: 20_000 };
      let result;
      if (workflowEvent) {
        const workflow = await readFile(new URL('../.github/workflows/portfolio-ci.yml', import.meta.url), 'utf8');
        const step = workflow.replaceAll('\r\n', '\n').match(/- name: Update approved public snapshot\n[\s\S]*?run: \|\n((?: {10}[^\n]*\n)+)/);
        assert.ok(step, 'Expected the protected refresh step');
        await writeFile(join(root, 'workflow-refresh.sh'), step[1].replace(/^ {10}/gm, ''));
        env.GITHUB_EVENT_NAME = workflowEvent;
        result = spawnSync(process.env.ISHU_WORKFLOW_BASH, ['workflow-refresh.sh'], options);
      } else if (manual && process.platform === 'win32') {
        result = spawnSync('npm run sync', { ...options, shell: true });
      } else {
        result = manual ? spawnSync('npm', ['run', 'sync'], options)
          : spawnSync(process.execPath, ['scripts/sync.mjs'], options);
      }
      assert.ifError(result.error);
      const log = (await read('requests.jsonl')).trim();
      return { ...result, requests: log ? log.split('\n').map(JSON.parse) : [] };
    },
  };
}

test('historical ETags survive migration and a manual refresh promotes only an explicitly reviewed earlier repository', async t => {
  const f = await fixture(t);
  const historicalCache = Object.fromEntries(Object.entries(f.replies).filter(([path]) => !path.startsWith(route(candidate))));
  await f.write(f.paths.cache, historicalCache);
  const first = await f.run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(first.requests.length, Object.keys(historicalCache).length);
  for (const { path, etag } of first.requests) assert.equal(etag, historicalCache[path].etag);
  const before = await f.load(f.paths.output);
  assert.equal(before.schema, 1);
  assert.deepEqual(before.earlier, []);
  assert.deepEqual(Object.keys(before.projects), projects.map(project => project.id));
  assert.deepEqual(before.projects.commerceiq.checks, ['npm-test']);
  assert.equal(before.projects.commerceiq.ci, true);
  assert.equal(before.projects.commerceiq.designDiagram, true);
  assert.match(before.projects.commerceiq.readmeSha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(before.collection.find(item => item.name === candidate),
    { id: projects.length + 1, name: candidate, visibility: 'public' });
  assert.deepEqual(await f.load(f.paths.review), [{ id: candidate, candidateCategory: 'Web engineering' }]);
  const migrated = await f.load(f.paths.cache);
  assert.equal(migrated[listing].data.at(-1), null);
  assert.deepEqual(migrated[route('commerceiq') + '/commits/main'].data, { commit, tree });
  for (const path of Object.values(f.paths)) {
    const output = await f.read(path);
    for (const marker of [privateName, rawMarker, Buffer.from(rawMarker).toString('base64')]) {
      assert.equal(output.includes(marker), false);
    }
  }

  f.config.approved = f.config.approved.filter(name => name !== candidate);
  f.config.earlier = [candidate, privateName];
  await f.write('approval.json', f.config);
  const manual = await f.run(null, { manual: true });
  assert.equal(manual.status, 0, manual.stderr);
  assert.match(manual.stdout, /Public GitHub snapshot refreshed/);
  assert.equal(manual.requests.find(request => request.path === listing).etag, migrated[listing].etag);
  assert.deepEqual(manual.requests.filter(request => !request.etag).map(request => request.path),
    [route(candidate) + '/commits/main', route(candidate) + '/languages']);
  const after = await f.load(f.paths.output);
  assert.deepEqual(after.projects, before.projects);
  assert.deepEqual(after.collection, before.collection);
  assert.ok(after.asOf > before.asOf);
  assert.deepEqual(after.earlier, [{ id: candidate, area: 'Web engineering', commit, updated: pushed }]);
  assert.deepEqual(await f.load(f.paths.review), []);

  f.config.earlier = [];
  await f.write('approval.json', f.config);
  assert.equal((await f.run()).status, 0);
  assert.deepEqual((await f.load(f.paths.output)).earlier, []);
  assert.deepEqual(await f.load(f.paths.review), [{ id: candidate, candidateCategory: 'Web engineering' }]);
  assert.equal(await f.read(f.paths.cache).then(raw => raw.includes(route(candidate))), false);
});

test('failed refresh preserves the complete last-known snapshot, cache and review queue', async t => {
  const f = await fixture(t);
  assert.equal((await f.run()).status, 0);
  const paths = Object.values(f.paths);
  const lastKnown = await Promise.all(paths.map(path => f.read(path)));
  for (const failure of [
    { path: listing, status: 'network', message: /GitHub API is unavailable/ },
    { path: listing, status: 429, message: /did not permit another synchronization request/ },
    { path: route('evidenceos') + '/languages', status: 503, message: /GitHub returned 503/ },
    { path: route('evidenceos') + '/git/trees/' + tree + '?recursive=1', status: 'truncated', message: /Incomplete GitHub source tree/ },
  ]) {
    const result = await f.run(failure);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /previous public snapshot was preserved/);
    assert.match(result.stderr, failure.message);
    assert.doesNotMatch(result.stderr, /synthetic-transport-detail/);
    assert.ok(result.requests.some(request => request.path === failure.path));
    assert.deepEqual(await Promise.all(paths.map(path => f.read(path))), lastKnown);
  }
  const recovered = await f.run();
  assert.equal(recovered.status, 0, recovered.stderr);
  const snapshot = await f.load(f.paths.output);
  assert.ok(snapshot.asOf > JSON.parse(lastKnown[0]).asOf);
  assert.deepEqual(snapshot.projects, JSON.parse(lastKnown[0]).projects);
});

if (process.env.ISHU_WORKFLOW_BASH) {
  test('protected refresh step restores historical output and handles push, schedule and manual dispatch separately', async t => {
    const f = await fixture(t);
    const backup = '.cache/last-valid.json';
    const run = (workflowEvent, status) => f.run(status ? { path: listing, status } : null, { workflowEvent });
    const seed = await run('workflow_dispatch');
    assert.equal(seed.status, 0, seed.stderr);
    const lastKnown = await f.read(backup);
    assert.equal(await f.read(f.paths.output), lastKnown);
    for (const [event, status] of [['push', 0], ['schedule', 1], ['workflow_dispatch', 1]]) {
      await f.write(f.paths.output, { schema: 1, projects: {}, earlier: [] });
      const result = await run(event, 503);
      assert.equal(result.status, status, result.stderr);
      assert.match(result.stderr, /GitHub returned 503/);
      assert.equal(await f.read(f.paths.output), lastKnown);
      assert.equal(await f.read(backup), lastKnown);
    }
    const manual = await run('workflow_dispatch');
    assert.equal(manual.status, 0, manual.stderr);
    assert.ok(manual.requests.every(request => request.etag));
    assert.notEqual(await f.read(backup), lastKnown);
    assert.equal(await f.read(f.paths.output), await f.read(backup));
  });
}
