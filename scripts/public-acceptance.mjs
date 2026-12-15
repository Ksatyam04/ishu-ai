import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';

const live = process.argv[2];
if (live && live !== 'https://ksatyam04.github.io/ishu-ai/') throw new Error('Use the exact approved public deployment URL.');
const local = 'http://127.0.0.1:5117/ishu-ai/';
const results = [];
const check = (name, args, timeout = 120_000) => {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', timeout });
  const exit = result.status ?? 1;
  results.push({ name, exit });
  if (result.error) throw result.error;
  if (exit !== 0) throw new Error(name + ' failed.');
};

let preview;
try {
  check('unit and numeric facts', ['--test']);
  check('public profile schema', ['scripts/validate-profile.mjs']);
  check('development evaluation', ['scripts/evaluate.mjs']);
  check('static build', ['scripts/build.mjs']);
  if (!live) {
    const occupied = await fetch(local, { signal: AbortSignal.timeout(600) }).then(() => true, () => false);
    if (occupied) throw new Error('The controlled preview port is already occupied.');
    preview = spawn(process.execPath, ['scripts/preview.mjs'], {
      env: { ...process.env, ISHU_PREVIEW_PORT: '5117' }, stdio: 'ignore', windowsHide: true,
    });
    let ready = false;
    for (let attempt = 0; attempt < 40 && preview.exitCode === null; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 125));
      ready = await fetch(local, { signal: AbortSignal.timeout(600) }).then(response => response.ok, () => false);
      if (ready) break;
    }
    if (!ready || preview.exitCode !== null) throw new Error('The controlled preview did not start.');
  }
  check('browser navigation and voice controls', ['scripts/browser.mjs', live ?? local], 180_000);
  check('profile and project conversations', ['scripts/profile-journey.mjs', live ?? local]);
  check('deployment identity and isolation', ['scripts/deployment.mjs', live ?? local]);
} finally {
  if (preview && preview.exitCode === null) {
    const exit = once(preview, 'exit');
    preview.kill();
    await exit;
  }
  await mkdir('test-results', { recursive: true });
  await writeFile('test-results/public-acceptance.json', JSON.stringify({ target: live ?? local, results }, null, 2) + '\n');
}
