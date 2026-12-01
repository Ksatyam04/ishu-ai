import assert from 'node:assert/strict';

const url = process.argv[2] || 'https://ksatyam04.github.io/ishu-ai/';
const base = new URL(url);
assert.ok(base.href === 'https://ksatyam04.github.io/ishu-ai/' ||
  (base.protocol === 'http:' && base.hostname === '127.0.0.1' && base.port === '5105'));
for (const [path, match] of [['', /ISHU.*engineering portfolio/], ['app.mjs', /renderDetail/],
  ['styles.css', /core-shell/], ['knowledge/snapshot.json', /commerceiq/]]) {
  const response = await fetch(new URL(path, base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, 200, path);
  assert.match(await response.text(), match);
}
const absent = await fetch(new URL('private/monitor.py', base), { redirect: 'error', signal: AbortSignal.timeout(15_000) });
assert.equal(absent.status, 404, 'private route must be absent');
console.log('Verified public HTML, app, stylesheet, project snapshot and private boundary at', base.href);
