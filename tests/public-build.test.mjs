import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { approvedDeployment, deploymentRecord } from '../site/deployments.mjs';
import { byId, earlierProjects } from '../site/catalog.mjs';
import { validateDeployments } from '../scripts/validate-deployments.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const internal = 'synthetic-internal-only';
const expected = ['app.mjs', 'catalog.mjs', 'core.mjs', 'deployments.mjs', 'index.html', 'intelligence.mjs',
  'knowledge/live-project-registry.json', 'knowledge/public-profile.json', 'knowledge/snapshot.json',
  'mark.svg', 'media/ishu-welcome.ogg', 'media/preview-billsense.jpg', 'media/preview-bookwise.jpg',
  'media/preview-inventory.jpg', 'profile.mjs', 'project-evidence.mjs', 'sound.mjs', 'speech.mjs',
  'state.mjs', 'styles.css'];

async function fixture(t) {
  const cache = join(root, '.cache');
  await mkdir(cache, { recursive: true });
  const checkout = await mkdtemp(join(cache, 'public-build-'));
  t.after(() => rm(checkout, { recursive: true, force: true }));
  await cp(join(root, 'site'), join(checkout, 'site'), { recursive: true });
  await mkdir(join(checkout, 'scripts'));
  for (const script of ['build.mjs', 'validate-profile.mjs', 'validate-deployments.mjs']) {
    await cp(join(root, 'scripts', script), join(checkout, 'scripts', script));
  }
  await mkdir(join(checkout, 'docs'));
  await cp(join(root, 'docs', 'deployment-smoke.json'), join(checkout, 'docs', 'deployment-smoke.json'));
  return checkout;
}

function build(cwd) {
  const result = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd, encoding: 'utf8', timeout: 20_000 });
  assert.ifError(result.error);
  return result;
}

test('the public artifact preserves the reviewed files and knowledge values', async t => {
  const checkout = await fixture(t);
  for (const path of ['private/monitor.py', 'site/private/monitor.py', 'site/knowledge/internal.json',
    '.portfolio/autopilot/state.json', 'evidence/checks/sample.json']) {
    const target = join(checkout, path);
    await mkdir(join(target, '..'), { recursive: true });
    await writeFile(target, internal);
  }
  const result = build(checkout);
  assert.equal(result.status, 0, result.stderr);
  const output = join(checkout, 'dist');
  const files = await readdir(output, { recursive: true, withFileTypes: true });
  const actual = files.filter(item => item.isFile()).map(item =>
    join(item.parentPath, item.name).slice(output.length + 1).replaceAll('\\', '/')).sort();
  assert.deepEqual(actual, expected);
  for (const path of actual) {
    const bytes = await readFile(join(output, path));
    const source = await readFile(join(checkout, 'site', path));
    if (['knowledge/public-profile.json', 'knowledge/snapshot.json'].includes(path)) {
      assert.deepEqual(JSON.parse(bytes), JSON.parse(source), path);
      assert.ok(bytes.length < source.length, path);
    } else {
      assert.deepEqual(bytes, source, path);
    }
    assert.equal(bytes.includes(internal), false, path);
  }
});

test('a stale internal output file stops the build before public files are copied', async t => {
  const checkout = await fixture(t);
  const output = join(checkout, 'dist');
  await mkdir(join(output, 'private'), { recursive: true });
  await writeFile(join(output, 'private', 'record.json'), internal);
  const result = build(checkout);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unexpected file in deployment output/);
  assert.deepEqual(await readdir(output), ['private']);
});

test('the public build rejects excluded identities in a stale source snapshot', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'snapshot.json');
  const snapshot = JSON.parse(await readFile(path, 'utf8'));
  const revision = 'a'.repeat(40);
  const staleSections = [
    { collection: [...snapshot.collection, { id: 1136151240, name: 'Renamed-Exclusion', visibility: 'public' }] },
    { earlier: [...snapshot.earlier, { id: 'GloBerra_fixture', commit: revision }] },
    { projects: { ...snapshot.projects, 'Globerra-fixture': { commit: revision } } },
  ];
  for (const stale of staleSections) {
    await writeFile(path, JSON.stringify({ ...snapshot, ...stale }));
    const result = build(checkout);
    assert.equal(result.status, 1, Object.keys(stale)[0]);
    assert.match(result.stderr, /Excluded repository in the public snapshot/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }
});

test('the public build rejects source records without a known public identity', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'snapshot.json');
  const snapshot = JSON.parse(await readFile(path, 'utf8'));
  const revision = 'a'.repeat(40);
  const name = 'Renamed-Exclusion';
  const staleSections = [
    { earlier: [...snapshot.earlier, { id: name, commit: revision }] },
    { projects: { ...snapshot.projects, [name]: { commit: revision } } },
    { collection: [...snapshot.collection, { id: 101, name, visibility: 'private' }] },
  ];
  for (const stale of staleSections) {
    await writeFile(path, JSON.stringify({ ...snapshot, ...stale }));
    const result = build(checkout);
    assert.equal(result.status, 1, Object.keys(stale)[0]);
    assert.match(result.stderr, /Source snapshot contains a record without a known public identity/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }
});

test('public source listings cannot carry implementation, launch, or asset fields', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'snapshot.json');
  const snapshot = JSON.parse(await readFile(path, 'utf8'));
  const record = { id: 101, name: 'Reviewed-Sample', visibility: 'public' };
  const review = { id: record.name, area: 'Web engineering', commit: 'a'.repeat(40), updated: null };
  const invalidListings = [
    { ...snapshot, collection: [...snapshot.collection, { ...record, id: '1136151240' }] },
    { ...snapshot, collection: [...snapshot.collection, { ...record, preview: 'media/preview-sample.jpg' }] },
    ...[
      { implementation: 'synthetic implementation evidence' },
      { launch: 'https://example.invalid/synthetic/' },
      { area: { asset: 'synthetic asset contents' } },
      { commit: { sha: review.commit } },
    ].map(fields => ({
      ...snapshot,
      collection: [...snapshot.collection, record],
      earlier: [...snapshot.earlier, { ...review, ...fields }],
    })),
  ];
  for (const listing of invalidListings) {
    await writeFile(path, JSON.stringify(listing));
    const result = build(checkout);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid public source listing metadata/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }

  await writeFile(path, JSON.stringify({
    ...snapshot,
    collection: [...snapshot.collection, record],
    earlier: [...snapshot.earlier, review],
  }));
  const valid = build(checkout);
  assert.equal(valid.status, 0, valid.stderr);
});

test('undeclared snapshot sections cannot bypass the public source listing schema', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'snapshot.json');
  const snapshot = JSON.parse(await readFile(path, 'utf8'));
  const invalidSnapshots = [
    { ...snapshot, presentations: [{ asset: internal }] },
    { ...snapshot, asOf: { asset: internal } },
    { ...snapshot, projects: [] },
    { ...snapshot, earlier: {} },
    { ...snapshot, collection: {} },
  ];
  for (const invalid of invalidSnapshots) {
    await writeFile(path, JSON.stringify(invalid));
    const result = build(checkout);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /Invalid public source snapshot format/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }

  delete snapshot.collection;
  await writeFile(path, JSON.stringify(snapshot));
  const legacy = build(checkout);
  assert.equal(legacy.status, 0, legacy.stderr);
});

test('the build withholds launch controls when the exact target lacks a matching receipt', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'docs', 'deployment-smoke.json');
  const review = JSON.parse(await readFile(path, 'utf8'));
  const project = earlierProjects.find(item => item.id === 'bookwise');
  const targets = review.projects[project.repository].targets;
  targets['original/'].url += '?different-release';
  await writeFile(path, JSON.stringify(review));
  const result = build(checkout);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Reviewed target must match the launch URL/);
  assert.deepEqual(await readdir(join(checkout, 'dist')), []);
});

test('the build rejects launch metadata on the unverified OpsLedger entry', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'live-project-registry.json');
  const registry = JSON.parse(await readFile(path, 'utf8'));
  const sourceListing = registry.projects.opsledger;
  const candidate = 'https://synthetic.invalid/opsledger/';
  for (const [metadata, error] of [
    [{ provider: 'GitHub Pages', verifiedAt: registry.reviewReceipt, verified: ['Synthetic launch claim'] },
      /Unverified deployment includes launch metadata: OpsLedger/],
    [{ name: { label: 'OpsLedger', launchUrl: candidate } }, /Invalid unverified deployment labels: OpsLedger/],
    [{ category: { label: 'Backend engineering', launchUrl: candidate } }, /Invalid unverified deployment labels: OpsLedger/],
    [{ category: candidate }, /Invalid unverified deployment labels: OpsLedger/],
  ]) {
    registry.projects.opsledger = { ...sourceListing, ...metadata };
    await writeFile(path, JSON.stringify(registry));
    const result = build(checkout);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, error);
    assert.doesNotMatch(result.stderr, /synthetic\.invalid/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }
});

test('the build rejects launch metadata outside the reviewed registry fields', async t => {
  const checkout = await fixture(t);
  const path = join(checkout, 'site', 'knowledge', 'live-project-registry.json');
  const registry = JSON.parse(await readFile(path, 'utf8'));
  registry.launchCandidates = { opsledger: 'https://synthetic.invalid/opsledger/' };
  await writeFile(path, JSON.stringify(registry));
  const result = build(checkout);
  assert.equal(result.status, 1, result.stdout);
  assert.match(result.stderr, /Unrecognized deployment registry fields/);
  assert.deepEqual(await readdir(join(checkout, 'dist')), []);
});

test('a generic Pages receipt cannot promote OpsLedger to online or offline', async t => {
  const checkout = await fixture(t);
  const registryPath = join(checkout, 'site', 'knowledge', 'live-project-registry.json');
  const reviewPath = join(checkout, 'docs', 'deployment-smoke.json');
  const registry = JSON.parse(await readFile(registryPath, 'utf8'));
  const review = JSON.parse(await readFile(reviewPath, 'utf8'));
  const url = 'https://ksatyam04.github.io/opsledger/';
  const pagesEntry = registry.projects['ishu-ai'];
  const pagesReceipt = review.projects['ishu-ai'];
  assert.equal(approvedDeployment(registry, { ...byId.opsledger, repository: 'ishu-ai' }), null);
  const online = { ...pagesEntry, name: 'OpsLedger', url, previousVerifiedUrl: null,
    source: `https://github.com/Ksatyam04/opsledger/tree/${pagesEntry.version}` };
  const onlineReceipt = { ...pagesReceipt, targets: { './': { ...pagesReceipt.targets['./'], url } } };
  const offline = { ...registry.projects.opsledger, status: 'offline', availability: 'offline' };
  for (const [entry, receipt] of [
    [online, onlineReceipt],
    [offline, { offlineUrl: url, observation: 'Synthetic outage fixture' }],
  ]) {
    registry.projects.opsledger = entry;
    review.projects.opsledger = receipt;
    assert.equal(approvedDeployment(registry, byId.opsledger), null);
    assert.equal(deploymentRecord(registry, byId.opsledger), null);
    await writeFile(registryPath, JSON.stringify(registry));
    await writeFile(reviewPath, JSON.stringify(review));
    const result = build(checkout);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /No supported deployment receipt for OpsLedger/);
    assert.deepEqual(await readdir(join(checkout, 'dist')), []);
  }
});

test('an offline deployment retains its previous URL without offering it as a launch', async () => {
  const registry = JSON.parse(await readFile(join(root, 'site', 'knowledge', 'live-project-registry.json'), 'utf8'));
  const review = JSON.parse(await readFile(join(root, 'docs', 'deployment-smoke.json'), 'utf8'));
  const project = earlierProjects.find(item => item.id === 'bookwise');
  const entry = registry.projects[project.repository];
  const source = entry.source;
  entry.source = source.replace(entry.version, '0'.repeat(40));
  assert.throws(() => validateDeployments(registry, review), /Reviewed release source must match/);
  entry.source = source;
  const previous = entry.url;
  Object.assign(entry, { status: 'offline', availability: 'offline', previousVerifiedUrl: previous,
    url: null, originalUrl: null });
  review.projects[project.repository] = { offlineUrl: previous, observation: 'Synthetic outage fixture' };
  validateDeployments(registry, review);
  assert.equal(deploymentRecord(registry, project), entry);
  assert.equal(approvedDeployment(registry, project), null);
  entry.url = previous;
  assert.equal(approvedDeployment(registry, project), null);
  assert.throws(() => validateDeployments(registry, review), /BookWise deployment/);
});

for (const location of ['site/knowledge', 'dist']) {
  test(`a redirected ${location} cannot be read or written by the public build`, async t => {
    const checkout = await fixture(t);
    const target = join(checkout, location);
    const privateDirectory = join(checkout, 'private');
    if (location === 'dist') await mkdir(privateDirectory);
    else await rename(target, privateDirectory);
    await writeFile(join(privateDirectory, 'internal.json'), internal);
    await symlink(privateDirectory, target, 'junction');
    const result = build(checkout);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid public build directory/);
    assert.equal(await readFile(join(privateDirectory, 'internal.json'), 'utf8'), internal);
    if (location === 'dist') assert.deepEqual(await readdir(privateDirectory), ['internal.json']);
  });
}
