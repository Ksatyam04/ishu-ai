import { createHash } from 'node:crypto';
import { mkdir, copyFile, readFile, readdir, lstat } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProfile } from './validate-profile.mjs';
import { publicProfile } from '../site/profile.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const allowed = new Set(['index.html', 'styles.css', 'mark.svg', 'app.mjs', 'intelligence.mjs',
  'catalog.mjs', 'profile.mjs', 'speech.mjs', 'state.mjs', 'core.mjs', 'sound.mjs',
  'knowledge/live-project-registry.json', 'knowledge/snapshot.json', 'knowledge/public-profile.json', 'media/ishu-welcome.ogg']);
validateProfile(publicProfile);
const studioHash = '0c4390eabc85d7a98d5930fe75fa4809169353fa6aab931848d72472afb3926b';
const privateMarkers = /(?:gh[pousr]_[A-Za-z0-9_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s:/@]+:[^\s/@]+@)/i;
const budget = 220 * 1024;
let size = 0;
for (const relative of allowed) {
  const source = join(root, 'site', relative);
  if (!(await lstat(source)).isFile() || (await lstat(source)).isSymbolicLink()) throw new Error('Invalid public build input.');
  const data = await readFile(source);
  if (relative === 'media/ishu-welcome.ogg') {
    if (data.length > 65536 || createHash('sha256').update(data).digest('hex') !== studioHash) {
      throw new Error('The reviewed studio recording does not match its approved hash.');
    }
  } else if (privateMarkers.test(data.toString('utf8'))) throw new Error('Sensitive value found in a public build input.');
  size += data.byteLength;
  const to = join(root, 'dist', relative);
  await mkdir(dirname(to), { recursive: true });
  await copyFile(source, to);
}
async function inventory(path, prefix = '') {
  for (const item of await readdir(path, { withFileTypes: true })) {
    const relative = prefix + item.name;
    if (item.isDirectory() && ['knowledge', 'media'].includes(relative)) await inventory(join(path, item.name), relative + '/');
    else if (!item.isFile() || !allowed.has(relative)) throw new Error('Unexpected file in deployment output: ' + relative);
  }
}
await inventory(join(root, 'dist'));
if (size > budget) throw new Error('Public static budget exceeded.');
console.log('Validated static build:', allowed.size, 'files,', size, 'uncompressed bytes.');
