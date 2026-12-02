import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { chromium } from 'playwright-core';
import { browserPrompts } from '../evaluation/regression-prompts.mjs';

const target = new URL(process.argv[2] ?? 'http://127.0.0.1:5105/ishu-ai/');
const output = resolve(process.argv[3] ?? 'test-results/media');
const local = target.protocol === 'http:' && target.hostname === '127.0.0.1' &&
  /^51\d{2}$/.test(target.port) && target.pathname === '/ishu-ai/';
assert.ok(local || target.href === 'https://ksatyam04.github.io/ishu-ai/');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.ISHU_BROWSER || 'msedge', headless: true });
const segments = [];
function timestamp(ms) {
  const seconds = Math.floor(ms / 1000);
  return '00:' + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
    String(seconds % 60).padStart(2, '0') + '.' + String(Math.floor(ms % 1000)).padStart(3, '0');
}

try {
  const size = { width: 1280, height: 720 };
  const context = await browser.newContext({ viewport: size, recordVideo: { dir: output, size } });
  const page = await context.newPage();
  const video = page.video();
  const captureStart = performance.now();
  await page.goto(target.href, { waitUntil: 'load' });
  await page.locator('#workspace[data-state="STANDBY"]').waitFor();
  const step = async (caption, action, hold = 3300) => {
    const start = performance.now() - captureStart;
    await action();
    // Editorial reading time belongs only in the recording script.
    await new Promise(ready => setTimeout(ready, hold));
    segments.push({ caption, start, end: performance.now() - captureStart });
  };
  const command = page.getByRole('textbox', { name: 'Ask ISHU a question' });
  const ask = async text => { await command.fill(text); await command.press('Enter'); };
  await step('Three curved Lacuna blades form the center of ISHU’s idle workspace.', async () => {});
  await step('Projects shifts the core to the side and opens the complete public collection.', async () => {
    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await page.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
  });
  await step('Open CommerceIQ and inspect an architecture component.', async () => {
    await page.getByRole('button', { name: /CommerceIQ/ }).click();
    await ask(browserPrompts.architecture);
    await page.getByText('Source files', { exact: true }).click();
  });
  await step('BookWise links to its verified static recommendation demo.', async () => {
    await ask('Open BookWise');
    await page.getByRole('link', { name: 'Open BookWise static demo' }).waitFor();
  });
  await step('Return to standby restores the core.', async () => {
    await ask(browserPrompts.standby);
    await page.locator('#scene').waitFor({ state: 'hidden' });
  }, 2100);
  await context.close();
  const recorded = await video.path();
  const caption = 'WEBVTT\n\n' + segments.map(({ start, end, caption }) =>
    timestamp(start) + ' --> ' + timestamp(end) + '\n' + caption).join('\n\n') + '\n';
  await writeFile(resolve(output, 'ishu-workstation.vtt'), caption);
  const details = { recorded, durationMs: Math.round(segments.at(-1).end), bytes: (await stat(recorded)).size, segments: segments.length };
  assert.ok(details.bytes > 10000);
  console.log(JSON.stringify(details));
} finally {
  await browser.close();
}
