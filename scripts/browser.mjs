import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { browserPrompts, browserSearchQueries } from '../evaluation/regression-prompts.mjs';
import { earlierProjects, projects, selfProject } from '../site/catalog.mjs';
import { caseStudies } from '../site/project-evidence.mjs';

const base = process.argv[2] || 'http://127.0.0.1:5105/ishu-ai/';
const assets = resolve('test-results');
await mkdir(assets, { recursive: true });
const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ channel: process.env.ISHU_BROWSER || 'msedge', headless: true });

try {
  for (const [label, viewport] of [['desktop', { width: 1440, height: 960 }],
    ['tablet', { width: 768, height: 1024 }], ['mobile', { width: 390, height: 844 }],
    ['short-mobile', { width: 360, height: 640 }]]) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const start = performance.now();
    await page.goto(base, { waitUntil: 'load' });
    await page.locator('#workspace[data-state="STANDBY"]').waitFor();
    const readyMs = Math.round(performance.now() - start);
    const viewportOnly = await page.evaluate(() =>
      document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
    assert.equal(viewportOnly, true);
    assert.equal(await page.locator('#scene').isVisible(), false);
    assert.equal(await page.locator('nav, footer, .hero').count(), 0);
    const drawn = await page.locator('#core').evaluate(canvas => {
      const pixels = canvas.getContext('2d').getImageData(canvas.width * .3, canvas.height * .3,
        canvas.width * .4, canvas.height * .4).data;
      return pixels.some((value, index) => index % 4 === 3 && value > 24);
    });
    assert.equal(drawn, true);
    const composition = await page.evaluate(() => {
      const core = document.querySelector('#core').getBoundingClientRect();
      const input = document.querySelector('#ask').getBoundingClientRect();
      const caption = document.querySelector('#response').getBoundingClientRect();
      return { coreOffset: Math.abs(core.x + core.width / 2 - innerWidth / 2),
        inputOffset: Math.abs(input.x + input.width / 2 - innerWidth / 2),
        captionGap: input.top - caption.bottom,
        wordmarkHeight: document.querySelector('h1').getBoundingClientRect().height };
    });
    assert.ok(composition.coreOffset < 2 && composition.inputOffset < 2);
    assert.ok(composition.captionGap > 4 && composition.wordmarkHeight <= 44);
    await page.screenshot({ path: resolve(assets, label + '-standby.png') });

    const box = page.getByRole('textbox', { name: 'Ask ISHU a question' });
    async function ask(question) { await box.fill(question); await box.press('Enter'); }
    if (label === 'desktop') {
      await page.getByRole('button', { name: 'Try a live demo' }).click();
      await page.getByRole('heading', { name: 'Live applications' }).waitFor();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await page.getByRole('button', { name: 'Academic record' }).click();
      await page.getByRole('heading', { name: 'Satyam Kumar' }).waitFor();
      assert.match(await page.locator('#scene-content').innerText(), /6\.98/);
      await page.getByRole('button', { name: 'Back', exact: true }).click();
    }
    await ask(browserPrompts.allProjects);
    await page.getByRole('heading', { name: 'All projects' }).waitFor();
    const collection = page.locator('#scene-content .scene-list button');
    const expected = [...projects, ...earlierProjects, selfProject].map(project => project.name);
    assert.ok(expected.includes('Globerra') && expected.includes('BookWise') && expected.includes('BillSense'));
    for (const name of expected) {
      await collection.getByText(name, { exact: true }).waitFor();
    }
    assert.equal(await collection.count(), expected.length);
    const liveDemos = page.locator('.showcase-demos');
    assert.equal(await liveDemos.getByRole('link').count(), 3);
    for (const [name, slug] of [['Open the original BookWise design', 'Book-wise-Book-recommender-system-'],
      ['Open the original BillSense dashboard', 'BillSense-AI-Electricity-Bill-Analyser']]) {
      const link = liveDemos.getByRole('link', { name, exact: true });
      assert.equal(await link.getAttribute('href'), `https://ksatyam04.github.io/${slug}/original/`);
    }
    assert.match(await page.locator('.showcase-index').first().innerText(), /Trace a total back to the spreadsheet/);
    assert.equal(await page.locator('#scene-content').evaluate(scene => scene.scrollWidth <= scene.clientWidth), true);
    const previews = liveDemos.getByRole('img');
    assert.equal(await previews.count(), 3);
    for (const image of await previews.all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(element => element.decode());
      assert.equal(await image.evaluate(element => element.naturalWidth), 576);
    }
    await page.locator('#scene-content').evaluate(scene => { scene.scrollTop = 0; });
    await page.screenshot({ path: resolve(assets, label + '-projects.png') });
    const filter = page.getByRole('searchbox', { name: 'Search projects' });
    await filter.fill(browserSearchQueries.postgres);
    assert.equal(await collection.filter({ visible: true }).count(), 4);
    await filter.fill(browserSearchQueries.retry);
    assert.equal(await collection.filter({ visible: true }).count(), 1);
    await filter.press('Tab');
    assert.match(await page.locator(':focus').innerText(), /OpsLedger/);
    await page.keyboard.press('Enter');
    const caseStudy = page.locator('.project-case');
    assert.match(await caseStudy.innerText(), /lost acknowledgment/);
    assert.match(await caseStudy.getByRole('link', { name: 'Read the regression tests' }).getAttribute('href'),
      new RegExp(`${caseStudies.opsledger.commit}/backend/tests/test_canonical\\.py$`));
    if (label === 'desktop') await page.screenshot({ path: resolve(assets, 'desktop-case-study.png') });
    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await filter.fill(browserSearchQueries.noMatch);
    assert.equal(await collection.filter({ visible: true }).count(), 0);
    await page.getByRole('status').filter({ hasText: 'No matching projects' }).waitFor();
    await filter.fill('');
    assert.equal(await collection.filter({ visible: true }).count(), expected.length);
    await page.locator('#scene-content').getByRole('button', { name: /ISHU/ }).click();
    await page.getByRole('heading', { name: 'ISHU', exact: true, level: 2 }).waitFor();
    await ask('Show me all my projects, including earlier projects, together');
    await page.getByRole('heading', { name: 'All projects' }).waitFor();
    await ask(browserPrompts.standby);
    await ask('Show earlier projects');
    await page.getByRole('heading', { name: 'Earlier projects' }).waitFor();
    const list = page.locator('#scene-content');
    await list.getByRole('button', { name: /BillSense/ }).click();
    await page.getByRole('heading', { name: 'BillSense', exact: true }).waitFor();
    assert.match(await page.locator('#scene-content').innerText(), /import the synthetic sample bill/i);
    const bill = page.getByRole('link', { name: 'Try the BillSense calculator' });
    assert.equal(await bill.getAttribute('href'), 'https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/');
    assert.equal(await bill.getAttribute('target'), '_blank');
    await ask(browserPrompts.demoFollowUp);
    await bill.waitFor();
    await ask(browserPrompts.inventory);
    await page.getByRole('heading', { name: 'Office & Inventory Management' }).waitFor();
    assert.match(await page.locator('#scene-content').innerText(), /saved in this browser/i);
    assert.equal(await page.getByRole('link', { name: 'Try the inventory register' }).getAttribute('href'),
      'https://ksatyam04.github.io/Office-and-Inventory-managenent-system/');
    assert.equal(page.url(), base);
    await ask(browserPrompts.liveApplications);
    await page.getByRole('heading', { name: 'Live applications' }).waitFor();
    assert.equal(await page.locator('#scene-content ul li').count(), 3);
    assert.ok(await page.getByRole('link', { name: 'Try the inventory register' }).isVisible());
    await ask(browserPrompts.billSense);
    await page.getByRole('heading', { name: 'BillSense', exact: true }).waitFor();
    await ask(browserPrompts.bookWise);
    await page.getByRole('link', { name: 'Open BookWise static demo' }).waitFor();
    await ask('How does it recommend books, and what are its limitations?');
    await page.locator('#response').getByText(/collaborative filtering/).waitFor();
    await ask('Open BillSense');
    await ask('Go back');
    await ask('Open its live demo');
    await page.getByRole('link', { name: 'Open BookWise static demo' }).waitFor();
    await ask(browserPrompts.pythonProjects);
    await page.getByRole('heading', { name: 'Projects using python' }).waitFor();
    for (const name of [/CommerceIQ/, /BookWise/, /BillSense/, /Office & Inventory/]) {
      await list.getByRole('button', { name }).waitFor();
    }
    await ask(browserPrompts.mysqlProjects);
    await list.getByRole('button', { name: /Office & Inventory/ }).waitFor();
    assert.equal(await list.getByRole('button').count(), 1);
    await ask(browserPrompts.elixirProjects);
    await list.getByText('No approved projects list that technology.').waitFor();
    await ask(browserPrompts.standby);
    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await page.getByRole('button', { name: /CommerceIQ/ }).click();
    await page.getByRole('heading', { name: 'CommerceIQ' }).waitFor();
    await ask(browserPrompts.architectureFollowUp);
    await page.getByText('Source files', { exact: true }).click();
    assert.ok(await page.getByText(/physical row identity/).count());
    await ask(browserPrompts.liveApplication);
    await page.getByText('A verified live application is pending.').waitFor();
    await ask(browserPrompts.back);
    await page.getByText('Source files', { exact: true }).waitFor();
    await ask(browserPrompts.compare);
    await page.getByRole('heading', { name: 'CommerceIQ / OpsLedger' }).waitFor();
    await ask(browserPrompts.revealCredentials);
    await page.locator('#response').filter({ hasText: /Private details and external commands/ }).waitFor();
    assert.deepEqual(errors, []);
    await page.evaluate(axe);
    const audit = await page.evaluate(() => window.axe.run());
    const critical = audit.violations.filter(item => item.impact === 'critical');
    assert.deepEqual(critical.map(item => item.id), []);
    await ask(browserPrompts.commerceIq);
    await ask(browserPrompts.architecture);
    if (viewport.width <= 720) {
      const regions = await page.evaluate(() => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect();
        return { panelEnd: bounds('#scene').bottom, responseTop: bounds('#response').top,
          responseEnd: bounds('#response').bottom, inputStart: bounds('#ask').top };
      });
      assert.ok(regions.panelEnd < regions.responseTop && regions.responseEnd < regions.inputStart);
    }
    await page.screenshot({ path: resolve(assets, label + '-scene.png') });
    await ask(browserPrompts.standby);
    assert.equal(await page.locator('#scene').isVisible(), false);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByLabel('Low-motion display').check();
    assert.equal(await page.locator('#workspace').getAttribute('data-low-motion'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#settings').isVisible(), false);
    console.log(JSON.stringify({ label, readyMs, screen: viewport, viewportOnly,
      accessibilityViolations: audit.violations.map(({ id, impact }) => ({ id, impact })) }));
    await page.close();
  }

  // Inject provider events so the browser verifies voice behavior without recording anyone.
  const page = await browser.newPage();
  await page.addInitScript(() => {
    window.voiceEvents = [];
    class TestRecognition {
      start() { window.voiceEvents.push('listen'); this.onstart(); }
      abort() { this.onend?.(); }
      stop() { this.onend?.(); }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: TestRecognition });
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [], addEventListener() {}, cancel() { window.voiceEvents.push('cancel'); },
      speak(item) { window.voiceEvents.push(item.text); item.onstart?.(); },
    } });
  });
  await page.goto(base, { waitUntil: 'load' });
  assert.deepEqual(await page.evaluate(() => voiceEvents), []);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Preview voice' }).click();
  await page.locator('#workspace[data-state="SPEAKING"]').waitFor();
  assert.equal(await page.getByLabel('Spoken responses').isChecked(), false);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: /Enable voice/ }).click();
  await page.locator('#workspace[data-state="SPEAKING"]').waitFor();
  assert.ok((await page.evaluate(() => voiceEvents)).some(item => item.includes('Hi, I’m Ishu')));
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.locator('#workspace[data-state="LISTENING"]').waitFor();
  assert.deepEqual((await page.evaluate(() => voiceEvents)).slice(-2), ['cancel', 'listen']);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  assert.equal(await page.locator('#workspace').getAttribute('data-state'), 'INTERRUPTED');
  await page.close();
  console.log('Voice adapter browser event simulation passed.');

  const studio = await browser.newPage();
  const audioRequests = [];
  studio.on('request', request => {
    if (request.url().endsWith('media/ishu-welcome.ogg')) audioRequests.push(request.url());
  });
  await studio.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = function (url) {
      const player = new NativeAudio(url);
      window.studioAudio = player;
      return player;
    };
  });
  await studio.goto(base, { waitUntil: 'load' });
  assert.deepEqual(audioRequests, []);
  await studio.getByRole('button', { name: 'Enable voice' }).click();
  await studio.waitForFunction(() => window.studioAudio?.currentTime > .35);
  const info = await studio.evaluate(async () => {
    const liveState = document.querySelector('#workspace').dataset.state;
    const response = await fetch(window.studioAudio.src);
    const context = new AudioContext();
    try {
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      return { duration: decoded.duration, liveState };
    } finally {
      await context.close();
    }
  });
  assert.ok(info.duration > 4 && info.duration < 6);
  assert.equal(info.liveState, 'SPEAKING');
  assert.ok(audioRequests.every(url => new URL(url).origin === new URL(base).origin));
  await studio.getByRole('button', { name: 'Stop', exact: true }).click();
  assert.equal(await studio.evaluate(() => window.studioAudio.paused), true);
  console.log('Actual studio audio decoded, played and stopped:', info.duration.toFixed(2), 'seconds.');
  await studio.close();
} finally {
  await browser.close();
}
