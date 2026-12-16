import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { browserPrompts, browserSearchQueries } from '../evaluation/regression-prompts.mjs';
import { earlierProjects, projects, selfProject } from '../site/catalog.mjs';
import { caseStudies } from '../site/project-evidence.mjs';
import deployments from '../site/knowledge/live-project-registry.json' with { type: 'json' };

const base = process.argv[2] || 'http://127.0.0.1:5105/ishu-ai/';
const assets = resolve('test-results');
await mkdir(assets, { recursive: true });
const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ channel: process.env.ISHU_BROWSER || 'msedge', headless: true });
const checkPublicSources = process.env.ISHU_VERIFY_PUBLIC_EVIDENCE === '1';
const evidenceAssets = resolve(assets, 'i04');
await mkdir(evidenceAssets, { recursive: true });

async function verifyEvidenceLink(page, link, id, path, open = false) {
  const expected = `https://github.com/Ksatyam04/${id}/blob/${caseStudies[id].commit}/${path}`;
  await verifyPublicFileLink(page, link, expected, open);
}

async function verifyPublicFileLink(page, link, expected, open) {
  assert.equal(await link.getAttribute('href'), expected);
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  assert.equal(await link.getAttribute('target'), '_blank');
  if (!open) return;

  const [popup] = await Promise.all([page.waitForEvent('popup'), link.press('Enter')]);
  try {
    await popup.waitForLoadState('domcontentloaded');
    assert.equal(popup.url(), expected);
    assert.ok((await popup.title()).includes(expected.split('/').at(-1)), 'Public GitHub file did not render');
  } finally {
    await popup.close();
  }
}

async function auditEvidenceView(page) {
  assert.equal(await page.locator('#scene-content').evaluate(panel =>
    panel.scrollWidth <= panel.clientWidth && panel.clientHeight > 0), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const audit = await page.evaluate(() => window.axe.run('#scene'));
  assert.deepEqual(audit.violations.map(({ id, impact }) => ({ id, impact })), []);
}

async function verifyEarlierReview(viewport, label) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const record = { id: 101, name: 'Earlier-Sample', visibility: 'public', archived: true };
  const pendingFork = { id: 102, name: 'Unreviewed-Fork', visibility: 'public', fork: true };
  const reviewedFork = { id: 103, name: 'Reviewed-Fork', visibility: 'public', fork: true };
  const archivedDemo = { id: 1136160879, name: 'Book-wise-Book-recommender-system-', visibility: 'public', archived: true };
  const scopeExcluded = [
    { id: 1136151240, name: 'Renamed-Exclusion', visibility: 'public' },
    { id: 105, name: 'GloBerra_fixture', visibility: 'public' },
  ];
  const excluded = [
    pendingFork,
    ...scopeExcluded,
    { id: 104, name: 'Synthetic-Private-Project', visibility: 'private' },
  ];
  const revision = 'a'.repeat(40);
  const source = 'https://github.com/Ksatyam04/' + record.name;
  const scene = page.locator('#scene-content');
  const link = scene.getByRole('link', { name: record.name, exact: true });
  const ask = async question => {
    const box = page.getByRole('textbox', { name: 'Ask ISHU a question' });
    await box.fill(question);
    await box.press('Enter');
  };
  let reviewed = false;
  await page.route(new URL('knowledge/snapshot.json', base).href, async route => {
    const response = await route.fetch();
    assert.ok(response.ok(), 'The preview must serve its project snapshot.');
    const snapshot = await response.json();
    await route.fulfill({
      response,
      json: { ...snapshot, collection: [record, reviewedFork, archivedDemo, ...excluded],
        earlier: reviewed
          ? [record, reviewedFork, ...scopeExcluded].map(project => ({ id: project.name, commit: revision })) : [] },
    });
  });
  try {
    await page.goto(base);
    await ask(browserPrompts.allProjects);
    await link.waitFor();
    assert.equal(await link.getAttribute('href'), source);
    assert.match(await link.locator('..').innerText(), /Public source.*Archived/);
    for (const project of [...excluded, reviewedFork]) {
      assert.equal(await scene.getByText(project.name, { exact: true }).count(), 0, project.name);
    }
    await ask('Show earlier projects');
    await page.getByRole('heading', { name: 'Earlier projects', exact: true }).waitFor();
    await scene.getByRole('button', { name: /BookWise.*Archived/ }).waitFor();
    assert.equal(await link.count(), 0);

    reviewed = true;
    await page.reload();
    await ask('Show earlier projects');
    await scene.getByRole('heading', { name: 'Reviewed public source' }).waitFor();
    assert.equal(await link.getAttribute('href'), source + '/tree/' + revision);
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    assert.match(await link.locator('..').innerText(), /Reviewed source.*Archived/);
    const forkLink = scene.getByRole('link', { name: reviewedFork.name, exact: true });
    assert.equal(await forkLink.getAttribute('href'), 'https://github.com/Ksatyam04/' + reviewedFork.name + '/tree/' + revision);
    assert.match(await forkLink.locator('..').innerText(), /Reviewed source.*Fork/);
    for (const project of scopeExcluded) {
      assert.equal(await scene.getByRole('link', { name: project.name, exact: true }).count(), 0, project.name);
    }
    assert.equal(await scene.getByRole('link', { name: /demo/i }).count(), 0);
    assert.equal(await scene.evaluate(panel => panel.scrollWidth <= panel.clientWidth), true);
    await page.screenshot({ path: resolve(assets, label + '-reviewed-earlier.png') });
    await ask(browserPrompts.allProjects);
    await link.waitFor();
    assert.equal(await link.getAttribute('href'), source + '/tree/' + revision);
    assert.match(await link.locator('..').innerText(), /Reviewed source/);
    for (const project of excluded) assert.equal(await scene.getByText(project.name, { exact: true }).count(), 0);
  } finally {
    await page.close();
  }
}

try {
  console.log('Browser version:', browser.version());
  if (new URL(base).hostname === '127.0.0.1') {
    await verifyEarlierReview({ width: 1440, height: 900 }, 'desktop');
    await verifyEarlierReview({ width: 390, height: 844 }, 'mobile');
    console.log('Earlier-project review and pinned source links verified on desktop and mobile with a synthetic snapshot.');
  }
  for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }],
    ['wide-desktop', { width: 1920, height: 1080 }],
    ['tablet', { width: 768, height: 1024 }], ['mobile', { width: 390, height: 844 }],
    ['short-mobile', { width: 360, height: 640 }]]) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const start = performance.now();
    const snapshotResponse = page.waitForResponse(response =>
      response.url() === new URL('knowledge/snapshot.json', base).href && response.ok());
    await page.goto(base, { waitUntil: 'load' });
    const snapshot = await (await snapshotResponse).json();
    await page.locator('#workspace[data-state="STANDBY"]').waitFor();
    await page.evaluate(axe);
    const readyMs = Math.round(performance.now() - start);
    const viewportOnly = await page.evaluate(() =>
      document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
    assert.equal(viewportOnly, true);
    assert.equal(await page.locator('#scene').isVisible(), false);
    assert.equal(await page.locator('nav, footer, .hero').count(), 0);
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#core');
      const pixels = canvas.getContext('2d').getImageData(canvas.width * .3, canvas.height * .3,
        canvas.width * .4, canvas.height * .4).data;
      return pixels.some((value, index) => index % 4 === 3 && value > 24);
    });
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
      await page.getByRole('heading', { name: 'Satyam Kumar', exact: true }).waitFor();
      assert.match(await page.locator('#scene-content').innerText(), /6\.98/);
      await page.getByRole('button', { name: 'Back', exact: true }).click();
    }
    await ask(browserPrompts.allProjects);
    await page.getByRole('heading', { name: 'All projects' }).waitFor();
    const collection = page.locator('#scene-content .scene-list button');
    const expected = [...projects, ...earlierProjects, selfProject].map(project => project.name);
    assert.ok(expected.includes('BookWise') && expected.includes('BillSense'));
    for (const name of expected) {
      await collection.getByText(name, { exact: true }).waitFor();
    }
    assert.equal(await collection.count(), expected.length);
    assert.equal(await page.locator('#scene-content').getByText(/Globerra/i).count(), 0);
    const liveDemos = page.locator('.showcase-demos');
    assert.equal(await liveDemos.getByRole('link').count(), 5);
    for (const project of earlierProjects) {
      const launch = liveDemos.getByRole('link', { name: project.demoLabel, exact: true });
      assert.equal(await launch.getAttribute('href'), `https://ksatyam04.github.io/${project.repository}/`);
      assert.equal(await launch.getAttribute('target'), '_blank');
    }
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
    await verifyEvidenceLink(page, caseStudy.getByRole('link', { name: 'Read the implementation' }), 'opsledger', caseStudies.opsledger.code);
    await verifyEvidenceLink(page, caseStudy.getByRole('link', { name: 'Read the regression tests' }), 'opsledger', caseStudies.opsledger.tests);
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
    await ask(browserPrompts.allProjects);
    await page.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
    const list = page.locator('#scene-content');
    await list.getByRole('button', { name: /BillSense/ }).click();
    await page.getByRole('heading', { name: 'BillSense', exact: true }).waitFor();
    assert.match(await list.innerText(), /187 kWh total ₹1,149\.04/);
    assert.match(await list.innerText(), /256 bytes.*UTF-8 files.*tariff,kwh.*one unquoted row/);
    const billsense = earlierProjects.find(project => project.id === 'billsense');
    const billRelease = deployments.projects[billsense.repository];
    assert.equal(await list.getByRole('link', { name: billsense.releaseSourceLabel }).getAttribute('href'), billRelease.source);
    assert.equal(await list.getByRole('link', { name: 'Original HTML source' }).getAttribute('href'), billsense.original.source);
    await ask('Which files can I import into it?');
    const importAnswer = page.locator('#response');
    assert.match(await importAnswer.innerText(), /synthetic TXT or one-row CSV up to 256 bytes\. PDFs and images are unsupported/);
    assert.equal(await importAnswer.evaluate(caption => caption.scrollHeight <= caption.clientHeight), true);
    await auditEvidenceView(page);
    await page.screenshot({ path: resolve(assets, label + '-billsense.png') });
    const bill = page.getByRole('link', { name: 'Try the BillSense calculator' });
    const billUrl = 'https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/';
    assert.equal(await bill.getAttribute('href'), billUrl);
    assert.equal(await bill.getAttribute('target'), '_blank');
    await ask(browserPrompts.demoFollowUp);
    await bill.waitFor();
    assert.match(await page.locator('#response').innerText(), /verified demo/);
    assert.deepEqual(page.context().pages(), [page], 'A demo request must wait for visitor activation.');
    if (process.env.ISHU_VERIFY_BILLSENSE_LAUNCH === '1' && ['desktop', 'mobile'].includes(label)) {
      const [popup] = await Promise.all([page.waitForEvent('popup'), bill.press('Enter')]);
      try {
        await popup.waitForURL(billUrl);
        await popup.getByRole('heading', { name: 'Import a synthetic bill', exact: true }).waitFor();
        await popup.getByLabel('Synthetic bill file').setInputFiles({
          name: 'apartment-215.csv', mimeType: 'text/csv', buffer: Buffer.from('tariff,kwh\napartment,215\n'),
        });
        await popup.getByRole('button', { name: 'Calculate imported bill' }).click();
        await popup.locator('#import-total').getByText('₹1,403.41', { exact: true }).waitFor();
        console.log(`${label}: BillSense opened at its approved URL and imported a synthetic CSV.`);
      } finally {
        await popup.close();
      }
    }
    await ask(browserPrompts.inventory);
    const inventory = earlierProjects.find(project => project.id === 'inventory');
    const inventoryRelease = deployments.projects[inventory.repository];
    await page.getByRole('heading', { name: inventory.name, exact: true }).waitFor();
    assert.match(await list.innerText(), /receive 5 Archive boxes and issue 15.*Reload to see 8 on hand, Reorder status/);
    assert.match(await list.innerText(), /survive reloads.*this site and browser profile.*without a shared database.*uses MySQL/i);
    const inventorySource = list.getByRole('link', { name: inventory.releaseSourceLabel });
    const inventorySourceUrl = `https://github.com/Ksatyam04/${inventory.repository}/tree/${inventoryRelease.version}`;
    assert.equal(await inventorySource.getAttribute('href'), inventorySourceUrl);
    await ask(browserPrompts.inventoryPersistence);
    const storageAnswer = page.locator('#response');
    assert.match(await storageAnswer.innerText(), /survive reloads and stay with this site and browser profile/i);
    assert.equal(await storageAnswer.evaluate(caption => caption.scrollHeight <= caption.clientHeight), true);
    await ask(browserPrompts.inventoryOtherDevice);
    assert.match(await storageAnswer.innerText(), /stay with this site and browser profile/i);
    await auditEvidenceView(page);
    await page.screenshot({ path: resolve(assets, label + '-inventory.png') });

    const register = list.getByRole('link', { name: inventory.demoLabel });
    const registerUrl = 'https://ksatyam04.github.io/Office-and-Inventory-managenent-system/';
    await ask(browserPrompts.demoFollowUp);
    await register.waitFor();
    assert.match(await page.locator('#response').innerText(), /verified demo/);
    assert.equal(await register.getAttribute('href'), registerUrl);
    assert.equal(await register.getAttribute('target'), '_blank');
    assert.equal(await register.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(page.url(), base);
    assert.deepEqual(page.context().pages(), [page], 'A demo request must wait for visitor activation.');
    if (process.env.ISHU_VERIFY_INVENTORY_LAUNCH === '1' && ['desktop', 'mobile'].includes(label)) {
      if (label === 'desktop') {
        const source = await page.request.get(inventorySourceUrl, { maxRedirects: 0, timeout: 15_000 });
        assert.equal(source.status(), 200, 'The revision-pinned GitHub reference must be public.');
        await source.dispose();
      }
      const [popup] = await Promise.all([page.waitForEvent('popup'), register.press('Enter')]);
      try {
        await popup.waitForURL(registerUrl);
        await popup.getByRole('heading', { name: 'Stock register', exact: true }).waitFor();
        await popup.locator('#stock tr[data-sku="BX-104"] .quantity').getByText('18', { exact: true }).waitFor();
        assert.equal(await popup.locator('#total-movements').innerText(), '0');
        console.log(`${label}: Inventory opened at its approved URL and rendered the fictional opening stock.`);
      } finally {
        await popup.close();
      }
    }
    await ask(browserPrompts.liveApplications);
    await page.getByRole('heading', { name: 'Live applications' }).waitFor();
    assert.equal(await page.locator('#scene-content ul li').count(), 3);
    for (const project of earlierProjects) {
      const launch = page.getByRole('link', { name: project.demoLabel, exact: true });
      assert.equal(await launch.getAttribute('href'), `https://ksatyam04.github.io/${project.repository}/`);
    }
    await ask(browserPrompts.billSense);
    await page.getByRole('heading', { name: 'BillSense', exact: true }).waitFor();
    await ask(browserPrompts.bookWise);
    await page.getByRole('link', { name: 'Open BookWise static demo' }).waitFor();
    assert.match(await list.innerText(), /Search for Mara Vale.*Save The Weather Room.*Remove/);
    const bookwise = earlierProjects.find(project => project.id === 'bookwise');
    const release = list.getByRole('link', { name: bookwise.releaseSourceLabel });
    const revision = deployments.projects[bookwise.repository].version;
    assert.equal(await release.getAttribute('href'), `https://github.com/Ksatyam04/${bookwise.repository}/tree/${revision}`);
    assert.equal(await list.getByRole('link', { name: 'Original HTML source' }).getAttribute('href'), bookwise.original.source);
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
    const heading = page.locator('#scene-title');
    assert.equal(await heading.innerText(), 'CommerceIQ');
    assert.equal(await heading.evaluate(element => document.activeElement === element), true);
    assert.match(await list.locator('.project-status').innerText(), /In development.*live application pending/);
    assert.match(await caseStudy.innerText(), /Trade-off.*explicit mapping/s);
    await auditEvidenceView(page);
    await page.screenshot({ path: resolve(evidenceAssets, `after-overview-${viewport.width}.png`) });
    await ask(browserPrompts.architectureFollowUp);
    await page.screenshot({ path: resolve(evidenceAssets, `after-architecture-${viewport.width}.png`) });
    const openPublicFiles = checkPublicSources && label === 'desktop';
    const commerceStudy = caseStudies.commerceiq;
    const sourceStep = list.locator('details').filter({ hasText: 'Source files' });
    await sourceStep.locator('summary').press('Enter');
    assert.equal(await sourceStep.getAttribute('open'), '');
    assert.ok(await sourceStep.getByText(/physical row identity/).isVisible());
    assert.match(await sourceStep.innerText(), /Implementation evidence.*complete publication/s);
    const designStep = list.locator('details').filter({ hasText: 'Dataset API' });
    assert.match(await designStep.locator('summary').innerText(), /Design context/);
    await designStep.locator('summary').press('Enter');
    await verifyEvidenceLink(page, designStep.getByRole('link'), 'commerceiq', 'docs/architecture.md', openPublicFiles);
    await designStep.locator('summary').press('Enter');
    await auditEvidenceView(page);
    await list.evaluate(element => { element.scrollTop = 0; });
    await page.screenshot({ path: resolve(evidenceAssets, `after-architecture-expanded-${viewport.width}.png`) });
    await verifyEvidenceLink(page, sourceStep.getByRole('link', { name: 'Read the implementation' }),
      'commerceiq', commerceStudy.code, openPublicFiles);
    await verifyEvidenceLink(page, sourceStep.getByRole('link', { name: 'Read the regression tests' }),
      'commerceiq', commerceStudy.tests, openPublicFiles);
    await ask(browserPrompts.liveApplication);
    await page.getByText('A verified live application is pending.').waitFor();
    assert.equal(await list.getByRole('link', { name: 'Launch live application' }).count(), 0);
    await ask(browserPrompts.back);
    await page.getByText('Source files', { exact: true }).waitFor();

    await page.getByRole('button', { name: 'Overview', exact: true }).press('Enter');
    const picker = page.getByLabel('Compare with');
    await picker.press('Home');
    await picker.press('ArrowDown');
    assert.equal(await picker.inputValue(), 'opsledger');
    await picker.press('Tab');
    assert.equal(await page.locator(':focus').innerText(), 'Compare');
    await page.keyboard.press('Enter');
    const compared = list.locator('.comparison-project');
    assert.deepEqual(await compared.getByRole('heading').allTextContents(), ['CommerceIQ', 'OpsLedger']);
    assert.equal(await heading.evaluate(element => document.activeElement === element), true);
    await auditEvidenceView(page);
    const cells = await compared.evaluateAll(cards => cards.map(card => ({ top: card.offsetTop, left: card.offsetLeft })));
    if (viewport.width < 600) assert.ok(cells[0].top < cells[1].top && cells[0].left === cells[1].left);
    else assert.ok(cells[0].top === cells[1].top && cells[0].left < cells[1].left);
    await page.screenshot({ path: resolve(evidenceAssets, `after-comparison-${viewport.width}.png`) });
    const opsLedger = compared.filter({ has: page.getByRole('heading', { name: 'OpsLedger', exact: true }) });
    assert.match(await opsLedger.innerText(), /stable request identity.*lost acknowledgment/s);
    await verifyEvidenceLink(page, opsLedger.getByRole('link', { name: 'Read OpsLedger tests' }),
      'opsledger', caseStudies.opsledger.tests, openPublicFiles);
    const beforeNamedLaunch = page.context().pages().length;
    await ask(browserPrompts.opsLedgerLaunch);
    assert.equal(await heading.innerText(), 'OpsLedger');
    await page.locator('#response').filter({ hasText: /OpsLedger has no verified public launch yet/ }).waitFor();
    await list.getByRole('button', { name: 'Media and live', pressed: true }).waitFor();
    assert.equal(await list.getByRole('link', { name: 'Launch live application' }).count(), 0);
    assert.equal(page.context().pages().length, beforeNamedLaunch);
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(), 'Compare projects');
    await ask(browserPrompts.opsLedgerLocalSetup);
    assert.equal(await heading.innerText(), 'OpsLedger');
    await page.locator('#response').filter({ hasText: /local walkthrough and PostgreSQL evidence/i }).waitFor();
    await list.getByRole('button', { name: 'Media and live', pressed: true }).waitFor();
    assert.equal(await list.getByRole('link', { name: 'Launch live application' }).count(), 0);
    assert.equal(page.context().pages().length, beforeNamedLaunch);
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(), 'Compare projects');
    await opsLedger.getByRole('button', { name: 'Open OpsLedger' }).press('Enter');
    await page.getByRole('button', { name: 'Source', exact: true }).press('Enter');
    await verifyEvidenceLink(page, list.getByRole('link', { name: 'Read the implementation' }),
      'opsledger', caseStudies.opsledger.code, openPublicFiles);
    // Pages refreshes public project revisions as part of its build.
    assert.match(snapshot.projects.opsledger.commit, /^[a-f0-9]{40}$/);
    assert.equal(await list.getByRole('link', { name: 'Public test report at snapshot revision' }).getAttribute('href'),
      `https://github.com/Ksatyam04/opsledger/blob/${snapshot.projects.opsledger.commit}/docs/test-results.md`);
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(), 'OpsLedger');
    const openPages = page.context().pages().length;
    await ask(browserPrompts.onlineFollowUp);
    assert.equal(await heading.innerText(), 'OpsLedger');
    await page.locator('#response').filter({ hasText: /OpsLedger has no verified public launch yet/ }).waitFor();
    await list.getByText('In development · live application pending', { exact: true }).waitFor();
    await ask(browserPrompts.localRunFollowUp);
    await page.locator('#response').filter({ hasText: /local walkthrough and PostgreSQL evidence/i }).waitFor();
    await list.getByRole('button', { name: 'Media and live', pressed: true }).waitFor();
    assert.equal(await list.getByRole('link', { name: 'GitHub repository' }).getAttribute('href'),
      'https://github.com/Ksatyam04/opsledger');
    await list.getByText(/Local demo verified approval, one stock adjustment and a durable audit trail/).waitFor();
    const releaseDocs = 'https://github.com/Ksatyam04/opsledger/blob/193932286aacf1ab17bfff12ec8bda81087565b8/docs/';
    await verifyPublicFileLink(page, list.getByRole('link', { name: 'Read the local release evidence' }),
      releaseDocs + 'o11-release-evidence.md', openPublicFiles);
    await verifyPublicFileLink(page, list.getByRole('link', { name: 'Follow the local demo walkthrough' }),
      releaseDocs + 'release-runbook.md', openPublicFiles);
    assert.equal(await list.getByRole('link', { name: 'Launch live application' }).count(), 0);
    assert.equal(page.context().pages().length, openPages);
    await auditEvidenceView(page);
    await page.screenshot({ path: resolve(evidenceAssets, `opsledger-launch-pending-${viewport.width}.png`) });
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(), 'OpsLedger');
    await page.keyboard.press('Escape');
    assert.equal(await heading.innerText(), 'Compare projects');

    await ask(browserPrompts.compare);
    assert.deepEqual(await compared.getByRole('heading').allTextContents(), ['CommerceIQ', 'OpsLedger']);
    await ask('Compare CommerceIQ with the book recommender');
    assert.deepEqual(await compared.getByRole('heading').allTextContents(), ['CommerceIQ', 'BookWise']);
    assert.match(await compared.last().innerText(), /Verified synthetic demo.*eight fictional books.*browser profile/s);
    await ask(browserPrompts.revealCredentials);
    await page.locator('#response').filter({ hasText: /Private details and external commands/ }).waitFor();
    assert.deepEqual(errors, []);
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
    const knowledgeMode = page.getByText('Local keyword search (BM25)', { exact: true });
    assert.equal(await knowledgeMode.isVisible(), true);
    assert.equal(await knowledgeMode.evaluate(label => {
      const settings = label.closest('#settings').getBoundingClientRect();
      const bounds = label.getBoundingClientRect();
      return bounds.top >= settings.top && bounds.bottom <= settings.bottom && bounds.right <= settings.right;
    }), true);
    await page.screenshot({ path: resolve(assets, label + '-knowledge-mode.png') });
    await page.getByLabel('Low-motion display').check();
    assert.equal(await page.locator('#workspace').getAttribute('data-low-motion'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#settings').isVisible(), false);
    console.log(JSON.stringify({ label, readyMs, screen: viewport, viewportOnly, evidenceJourneys: 2,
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
