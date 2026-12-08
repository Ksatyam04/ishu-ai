import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const internal = 'synthetic-internal-only';
const expected = ['app.mjs', 'catalog.mjs', 'core.mjs', 'index.html', 'intelligence.mjs',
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
  for (const script of ['build.mjs', 'validate-profile.mjs']) {
    await cp(join(root, 'scripts', script), join(checkout, 'scripts', script));
  }
  return checkout;
}

function build(cwd) {
  const result = spawnSync(process.execPath, ['scripts/build.mjs'], { cwd, encoding: 'utf8', timeout: 20_000 });
  assert.ifError(result.error);
  return result;
}

test('the public artifact contains exactly the reviewed files with their source bytes', async t => {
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
    assert.deepEqual(bytes, await readFile(join(checkout, 'site', path)), path);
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
