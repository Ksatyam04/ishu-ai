import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { publicProfile } from '../site/profile.mjs';
import { previews } from '../site/project-evidence.mjs';

const url = process.argv[2] || 'https://ksatyam04.github.io/ishu-ai/';
const base = new URL(url);
assert.ok(base.href === 'https://ksatyam04.github.io/ishu-ai/' ||
  (base.protocol === 'http:' && base.hostname === '127.0.0.1' && /^51\d{2}$/.test(base.port)));
for (const [path, match] of [['', /id="workspace"/], ['app.mjs', /renderDetail/],
  ['styles.css', /core-position/], ['core.mjs', /createCore/],
  ['state.mjs', /STANDBY/], ['sound.mjs', /createCues/], ['knowledge/snapshot.json', /commerceiq/],
  ['knowledge/live-project-registry.json', /ishu-ai/]]) {
  const response = await fetch(new URL(path, base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, 200, path);
  assert.match(await response.text(), match);
}
const profile = await fetch(new URL('knowledge/public-profile.json', base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
assert.equal(profile.status, 200, 'approved public profile');
assert.deepEqual(await profile.json(), publicProfile, 'deployed approved facts must match this release');
const recording = await fetch(new URL('media/ishu-welcome.ogg', base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
assert.equal(recording.status, 200, 'studio voice asset');
assert.equal(createHash('sha256').update(Buffer.from(await recording.arrayBuffer())).digest('hex'),
  '0c4390eabc85d7a98d5930fe75fa4809169353fa6aab931848d72472afb3926b', 'studio voice digest');
for (const image of Object.values(previews)) {
  const capture = await fetch(new URL(image.path, base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  assert.equal(capture.status, 200, image.path);
  assert.match(capture.headers.get('content-type'), /^image\/jpeg\b/i);
  assert.equal(createHash('sha256').update(Buffer.from(await capture.arrayBuffer())).digest('hex'), image.sha256, image.path);
}
for (const path of ['private/monitor.py', 'private/data/status.json', '.portfolio/autopilot/state.json',
  '.portfolio/autopilot/control.json', 'evidence/checks/sample.json', 'TASKS.json']) {
  const absent = await fetch(new URL(path, base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  assert.equal(absent.status, 404, 'private route must be absent: ' + path);
}
console.log('Verified public HTML, app, stylesheet, project snapshot and private boundary at', base.href);
