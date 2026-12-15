import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, lstat, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const allowed = new Set(['index.html', 'styles.css', 'mark.svg', 'app.mjs', 'intelligence.mjs',
  'catalog.mjs', 'profile.mjs', 'speech.mjs', 'state.mjs', 'core.mjs', 'sound.mjs', 'project-evidence.mjs', 'deployments.mjs',
  'knowledge/live-project-registry.json', 'knowledge/snapshot.json', 'knowledge/public-profile.json', 'media/ishu-welcome.ogg']);
const studioHash = '0c4390eabc85d7a98d5930fe75fa4809169353fa6aab931848d72472afb3926b';
const privateMarkers = /(?:gh[pousr]_[A-Za-z0-9_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s:/@]+:[^\s/@]+@)/i;
const budget = 220 * 1024;
const sourceRoot = join(root, 'site');
const outputRoot = join(root, 'dist');
const assetDirectories = ['knowledge', 'media'];

async function requireDirectory(path) {
  if (!(await lstat(path)).isDirectory()) throw new Error('Invalid public build directory.');
}

async function sourceFile(relative) {
  const source = join(sourceRoot, relative);
  const info = await lstat(source);
  if (!info.isFile() || info.nlink !== 1) throw new Error('Invalid public build input.');
  return source;
}

async function inventory(path, prefix = '') {
  await requireDirectory(path);
  for (const item of await readdir(path, { withFileTypes: true })) {
    const relative = prefix + item.name;
    const child = join(path, item.name);
    if (item.isDirectory() && assetDirectories.includes(relative)) await inventory(child, relative + '/');
    else if (!item.isFile() || !allowed.has(relative) || (await lstat(child)).nlink !== 1) {
      throw new Error('Unexpected file in deployment output.');
    }
  }
}

await requireDirectory(sourceRoot);
for (const directory of assetDirectories) await requireDirectory(join(sourceRoot, directory));
for (const file of ['profile.mjs', 'knowledge/public-profile.json', 'project-evidence.mjs', 'catalog.mjs', 'deployments.mjs']) {
  await sourceFile(file);
}
const { validateProfile } = await import('./validate-profile.mjs');
const { publicProfile } = await import('../site/profile.mjs');
const { earlierProjects, isOwnerExcludedRepository, projects } = await import('../site/catalog.mjs');
const { previews } = await import('../site/project-evidence.mjs');
const { validateDeployments } = await import('./validate-deployments.mjs');
validateProfile(publicProfile);
const images = new Map(Object.values(previews).map(image => [image.path, image.sha256]));
if ([...images.keys()].some(path => !/^media\/preview-[a-z]+\.jpg$/.test(path))) {
  throw new Error('Invalid reviewed preview path.');
}
for (const path of images.keys()) allowed.add(path);

await mkdir(outputRoot, { recursive: true });
await inventory(outputRoot);

const compactKnowledge = new Set(['knowledge/public-profile.json', 'knowledge/snapshot.json']);
const assets = new Map();
let size = 0;
for (const relative of allowed) {
  const data = await readFile(await sourceFile(relative));
  if (relative === 'media/ishu-welcome.ogg') {
    if (data.length > 65536 || createHash('sha256').update(data).digest('hex') !== studioHash) {
      throw new Error('The reviewed studio recording does not match its approved hash.');
    }
  } else if (images.has(relative)) {
    if (data.length > 24 * 1024 || createHash('sha256').update(data).digest('hex') !== images.get(relative)) {
      throw new Error('The reviewed screenshot does not match its approved hash: ' + relative);
    }
  } else if (privateMarkers.test(data.toString('utf8'))) throw new Error('Sensitive value found in a public build input.');
  const output = compactKnowledge.has(relative) ? Buffer.from(JSON.stringify(JSON.parse(data))) : data;
  size += output.byteLength;
  if (size > budget) throw new Error('Public static budget exceeded.');
  assets.set(relative, output);
}
const snapshot = JSON.parse(assets.get('knowledge/snapshot.json'));
const snapshotFields = new Set(['schema', 'asOf', 'projects', 'earlier', 'collection']);
const updateTime = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
if (snapshot?.schema !== 1 || Object.keys(snapshot).some(key => !snapshotFields.has(key)) ||
    typeof snapshot.asOf !== 'string' || !updateTime.test(snapshot.asOf) ||
    !snapshot.projects || typeof snapshot.projects !== 'object' || Array.isArray(snapshot.projects) ||
    !Array.isArray(snapshot.earlier) ||
    (Object.hasOwn(snapshot, 'collection') && !Array.isArray(snapshot.collection))) {
  throw new Error('Invalid public source snapshot format. Refresh the approved snapshot before building.');
}
const collection = snapshot.collection ?? [];
const earlierNames = snapshot.earlier.map(({ id }) => id);
const evidenceNames = Object.keys(snapshot.projects);
if (collection.some(isOwnerExcludedRepository) ||
    [...earlierNames, ...evidenceNames].some(name => isOwnerExcludedRepository({ name }))) {
  throw new Error('Excluded repository in the public snapshot. Refresh the approved snapshot before building.');
}

const flagshipIds = new Set(projects.map(project => project.id));
const publicNames = new Set(snapshot.collection?.map(record => record.name) ??
  earlierProjects.map(project => project.repository));
const publicIds = new Set([...publicNames].map(name => name.toLowerCase()));
if (collection.some(record => record.visibility !== 'public') ||
    earlierNames.some(name => !publicNames.has(name)) ||
    evidenceNames.some(id => !flagshipIds.has(id) || (snapshot.collection && !publicIds.has(id)))) {
  throw new Error('Source snapshot contains a record without a known public identity. Refresh the approved snapshot before building.');
}

const listingFields = new Set(['id', 'name', 'visibility', 'archived', 'fork', 'empty']);
const listingFlags = ['archived', 'fork', 'empty'];
const reviewFields = new Set(['id', 'area', 'commit', 'updated']);
const repositoryName = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;
const revision = /^[a-f0-9]{40}$/;
const invalidListing = collection.some(record => Object.keys(record).some(key => !listingFields.has(key)) ||
  !Number.isSafeInteger(record.id) || record.id <= 0 ||
  typeof record.name !== 'string' || !repositoryName.test(record.name) ||
  listingFlags.some(key => Object.hasOwn(record, key) && typeof record[key] !== 'boolean'));
const invalidReview = snapshot.earlier.some(record => Object.keys(record).some(key => !reviewFields.has(key)) ||
  typeof record.commit !== 'string' || !revision.test(record.commit) ||
  (record.area !== undefined && (typeof record.area !== 'string' || !/^[A-Za-z ]{1,32}$/.test(record.area))) ||
  (record.updated != null && (typeof record.updated !== 'string' || !updateTime.test(record.updated))));
if (invalidListing || invalidReview) {
  throw new Error('Invalid public source listing metadata. Refresh the approved snapshot before building.');
}

const registry = JSON.parse(assets.get('knowledge/live-project-registry.json'));
await requireDirectory(join(root, 'docs'));
const receiptPath = join(root, 'docs/deployment-smoke.json');
const receiptInfo = await lstat(receiptPath);
if (!receiptInfo.isFile() || receiptInfo.nlink !== 1) throw new Error('Invalid deployment smoke receipt.');
const receipt = JSON.parse(await readFile(receiptPath, 'utf8'));
validateDeployments(registry, receipt);

for (const [relative, data] of assets) {
  const target = join(outputRoot, relative);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, data);
}
await inventory(outputRoot);
console.log('Validated static build:', allowed.size, 'files,', size, 'uncompressed bytes.');
