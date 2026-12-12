import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { browserPrompts, unsupportedPrompts } from '../evaluation/regression-prompts.mjs';
import { earlierProjects, owner, selfProject } from '../site/catalog.mjs';
import { pagesLaunchUrl as rootUrl, pagesProjects } from '../site/deployments.mjs';

const watched = {
  'ishu-ai': ['app.mjs', 'catalog.mjs', 'intelligence.mjs', 'knowledge/live-project-registry.json'],
  bookwise: ['browse.js', 'shortlist.js', 'library.css', 'bookwise.svg', 'book-low-tide.html',
    'original/recommend.html', 'original/book-low-tide.html', 'original/original-support.css'],
  billsense: ['bill.css', 'bill.mjs', 'tariff.mjs', 'import.mjs', 'sample.txt', 'original/original.css', 'original/original.mjs'],
  inventory: ['desk.mjs', 'inventory.css', 'inventory.mjs'],
};
const fetchExact = async url => {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, 200, url);
  assert.equal(response.url, url);
  return response;
};
const json = async url => (await fetchExact(url)).json();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const receiptPath = new URL('../docs/deployment-smoke.json', import.meta.url);
const args = process.argv.slice(2);
const selectableProjects = pagesProjects.filter(project => project !== selfProject);
const selectors = args.filter(arg => selectableProjects.some(project => arg === '--' + project.id));
assert.ok(args.every(arg => arg === '--pinned' || selectors.includes(arg)) &&
  new Set(args).size === args.length && selectors.length <= 1,
  'Usage: registry-smoke.mjs [--pinned] [--bookwise | --billsense | --inventory]');
const pin = args.includes('--pinned') ? JSON.parse(await readFile(receiptPath, 'utf8')) : null;
const collection = selectors.length ? selectableProjects.filter(project => project.id === selectors[0].slice(2))
  : pagesProjects;

async function providerDeployment(project) {
  const api = `https://api.github.com/repos/${owner}/${project.repository}`;
  const [deployment] = await json(api + '/deployments?environment=github-pages&per_page=1');
  assert.ok(Number.isSafeInteger(deployment?.id) && deployment.id > 0);
  const [status] = await json(api + '/deployments/' + deployment.id + '/statuses');
  assert.equal(status?.state, 'success');
  assert.equal(status.environment_url, rootUrl(project));
  return { deploymentId: deployment.id, revision: deployment.sha };
}

async function servedRevision(project, routes) {
  const { deploymentId, revision } = pin ? pin.projects[project.repository] : await providerDeployment(project);
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert.ok(Number.isSafeInteger(deploymentId) && deploymentId > 0);
  const source = project === selfProject ? 'site/' : 'docs/';
  const raw = `https://raw.githubusercontent.com/${owner}/${project.repository}/${revision}/`;
  const assets = {};
  for (const path of [...routes, ...watched[project.id]]) {
    const file = source + path + (path === '' || path.endsWith('/') ? 'index.html' : '');
    const [response, original] = await Promise.all([fetchExact(rootUrl(project) + path), fetchExact(raw + file)]);
    if (!path || path.endsWith('/') || path.endsWith('.html')) {
      assert.match(response.headers.get('content-type') ?? '', /^text\/html\b/i);
    }
    const served = digest(Buffer.from(await response.arrayBuffer()));
    assert.equal(served, digest(Buffer.from(await original.arrayBuffer())),
      'Served bytes differ from Pages revision for ' + file);
    assets[path || './'] = served;
  }
  return { deploymentId, revision, assets };
}

async function ask(page, prompt) {
  await page.locator('#query').fill(prompt);
  await page.locator('#query').press('Enter');
}

async function ishu(page) {
  await ask(page, browserPrompts.allProjects);
  await page.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
  await ask(page, browserPrompts.bookWise);
  await page.getByRole('heading', { name: 'BookWise', exact: true }).waitFor();
  await ask(page, browserPrompts.demoFollowUp);
  const launch = page.getByRole('link', { name: earlierProjects[0].demoLabel });
  assert.equal(await launch.getAttribute('href'), rootUrl(earlierProjects[0]));
  assert.equal(page.url(), rootUrl(selfProject), 'The prompt must leave activation to the visitor.');
  assert.deepEqual(page.context().pages(), [page], 'The prompt must leave tab activation to the visitor.');
  const [popup] = await Promise.all([page.waitForEvent('popup'), launch.press('Enter')]);
  try {
    await popup.getByRole('heading', { name: 'Reading index', exact: true }).waitFor();
    assert.equal(popup.url(), rootUrl(earlierProjects[0]));
  } finally {
    await popup.close();
  }
  await ask(page, browserPrompts.commerceIq);
  await page.getByRole('heading', { name: 'CommerceIQ', exact: true }).waitFor();
  await ask(page, browserPrompts.liveApplication);
  await page.getByText('A verified live application is pending.', { exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Launch live application' }).count(), 0);
  await ask(page, unsupportedPrompts[3]);
  assert.equal(page.url(), rootUrl(selfProject));
  assert.deepEqual(page.context().pages(), [page]);
  return 'Project collection, BookWise follow-up and explicit popup, unavailable flagship and unsupported URL';
}

async function bookwise(page) {
  const query = page.locator('#query');
  await query.fill('No such synthetic title');
  await page.locator('#catalog-empty').waitFor();
  await page.getByRole('button', { name: 'Clear search' }).click();
  const count = page.locator('#catalog-count');
  await count.getByText('8 books', { exact: true }).waitFor();
  await query.fill('low tide');
  await count.getByText('1 book', { exact: true }).waitFor();
  await query.fill('Mara Vale');
  await count.getByText('2 books', { exact: true }).waitFor();
  const detail = new URL('book-low-tide.html', page.url());
  detail.searchParams.set('q', 'Mara Vale');
  await page.locator('#catalog').getByRole('link', { name: 'Maps at Low Tide', exact: true }).click();
  await page.waitForURL(detail.href);
  await page.getByRole('heading', { name: 'Maps at Low Tide', level: 1, exact: true }).waitFor();
  await page.getByRole('heading', { name: 'Readers of Maps at Low Tide also liked' }).waitFor();
  const first = page.locator('.recommendations li').first();
  await first.getByRole('link', { name: 'The Weather Room', exact: true }).waitFor();
  await first.getByText('4 shared fictional readers', { exact: true }).waitFor();
  const save = first.getByRole('button', { name: 'Save recommendation The Weather Room to reading list' });
  await save.press('Space');
  const saved = page.locator('#saved-titles').getByRole('link', { name: 'The Weather Room', exact: true });
  await saved.waitFor();
  await page.reload();
  await saved.waitFor();
  await page.getByRole('button', { name: 'Remove The Weather Room from reading list' }).click();
  await saved.waitFor({ state: 'detached' });
  await page.reload();
  await page.locator('#shortlist-empty').waitFor();
  assert.equal(await saved.count(), 0);
  return 'Title and author search, empty search recovery, first recommendation with four shared readers, keyboard save, reload, remove and reload';
}

async function originalBookwise(page) {
  const resultUrl = new URL('book-low-tide.html', page.url()).href;
  await page.getByRole('heading', { name: 'Discover Your Next Favorite Book' }).waitFor();
  await page.getByRole('link', { name: 'Get Recommendations', exact: true }).click();
  await page.getByRole('heading', { name: 'Get Personalized Book Recommendations' }).waitFor();
  assert.ok(page.url().endsWith('/original/recommend.html'));
  await page.locator('#book').selectOption('low-tide');
  await page.locator('#book-form button[type="submit"]').click();
  await page.waitForURL(resultUrl);
  await page.getByRole('heading', { name: 'Recommended For You' }).waitFor();
  await page.getByRole('heading', { name: 'The Weather Room', level: 3, exact: true }).waitFor();
  return 'Original landing page and recommendation form reach the synthetic title-specific results';
}

async function billsense(page) {
  await page.locator('#tariff').selectOption('household');
  await page.locator('#baseline').fill('125');
  await page.locator('#proposed').fill('200');
  await page.getByRole('button', { name: 'Compare bills' }).click();
  assert.match(await page.locator('#current-total').innerText(), /627\.58/);
  assert.match(await page.locator('#proposed-total').innerText(), /1,098\.50/);
  const attach = (name, mimeType, buffer) => page.locator('#bill-file').setInputFiles({
    name, mimeType, buffer: Buffer.from(buffer),
  });
  const calculate = () => page.getByRole('button', { name: 'Calculate imported bill' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download a sample file' }).click()]);
  assert.equal(download.url(), new URL('sample.txt', page.url()).href);
  assert.equal(download.suggestedFilename(), 'sample.txt');
  const traffic = [];
  page.on('request', request => traffic.push(request.url()));
  await attach('sample.txt', 'text/plain', await readFile(await download.path()));
  await calculate();
  const total = page.locator('#import-total');
  const details = page.locator('#import-details');
  const charges = page.locator('#import-charges tr');
  await total.getByText('₹1,149.04', { exact: true }).waitFor();
  assert.match(await details.innerText(), /Apartment sample.*187 kWh/);
  const fresh = () => attach('apartment-215.csv', 'text/csv', 'tariff,kwh\napartment,215\n');
  await fresh();
  await calculate();
  await total.getByText('₹1,403.41', { exact: true }).waitFor();
  assert.match(await details.innerText(), /Apartment sample.*215 kWh/);
  assert.equal(await charges.count(), 6);
  await attach('out-of-range.csv', 'text/csv', 'tariff,kwh\napartment,5001\n');
  await calculate();
  await page.locator('#import-notice').getByText(/0 to 5,000/).waitFor();
  assert.equal(await total.textContent(), '');
  assert.equal(await charges.count(), 0);
  await attach('unsupported.pdf', 'application/pdf', '%PDF-1.4\n');
  await calculate();
  await page.locator('#import-notice').getByText('Choose a BillSense synthetic .txt or .csv file.').waitFor();
  assert.equal(await total.textContent(), '');
  await fresh();
  await calculate();
  await total.getByText('₹1,403.41', { exact: true }).waitFor();
  assert.match(await page.locator('#current-total').innerText(), /627\.58/);
  assert.match(await page.locator('#proposed-total').innerText(), /1,098\.50/);
  assert.deepEqual(traffic, [], 'Import made an unexpected network request.');
  return '125/200 kWh comparison, downloaded TXT (187 kWh, ₹1,149.04), fresh CSV (215 kWh, ₹1,403.41, six charges), 5,001 kWh and PDF rejection, successful retry with comparison retained and no file upload';
}

async function originalBillsense(page) {
  await page.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
  await page.locator('#m-discom').selectOption('household');
  await page.locator('#m-units').fill('125');
  await page.getByRole('button', { name: 'Calculate bill', exact: true }).click();
  assert.match(await page.locator('#kv-a').innerText(), /627\.58/);
  await page.locator('#m-units').fill('5001');
  await page.getByRole('button', { name: 'Calculate bill', exact: true }).click();
  await page.locator('#m-notice').getByText(/0 to 5,000/).waitFor();
  return 'Original dashboard calculates the matching synthetic total and rejects out-of-range usage';
}

async function inventory(page) {
  const row = page.locator('#stock tr[data-sku="BX-104"]');
  const balance = row.locator('.quantity');
  const movements = page.locator('#total-movements');
  const journal = page.locator('#journal tr');
  const notice = page.locator('#notice');
  await balance.getByText('18', { exact: true }).waitFor();
  assert.equal(await movements.innerText(), '0');
  assert.equal(await journal.count(), 0);

  const requests = [];
  const watchRequest = request => requests.push(request.url());
  page.on('request', watchRequest);
  await page.locator('#item').selectOption('BX-104');
  const move = async (direction, units) => {
    await page.locator('#direction').selectOption(direction);
    await page.locator('#units').fill(units);
    await page.locator('#save-movement').press('Enter');
  };
  await move('in', '5');
  await notice.getByText(/23 on hand/).waitFor();
  await move('out', '15');
  await notice.getByText(/8 on hand/).waitFor();
  await move('out', '9');
  await notice.getByText(/Only 8 units are on hand/).waitFor();
  assert.equal(await balance.innerText(), '8');
  assert.equal(await movements.innerText(), '2');
  assert.deepEqual(requests, [], 'Stock movements made an unexpected network request.');
  page.off('request', watchRequest);

  await page.reload();
  await balance.getByText('8', { exact: true }).waitFor();
  assert.equal(await row.locator('.state').innerText(), 'Reorder');
  assert.equal(await movements.innerText(), '2');
  assert.equal(await journal.count(), 2);
  assert.match(await journal.nth(0).innerText(), /Archive boxes\s+BX-104 · #2\s+Stock out\s+−15 units\s+23 → 8/);
  assert.match(await journal.nth(1).innerText(), /Archive boxes\s+BX-104 · #1\s+Stock in\s+\+5 units\s+18 → 23/);
  return 'A fresh context starts with 18 Archive boxes and no movements. Receive 5, issue 15 and reject an issue of 9 without a network request. Reload retains 8 on hand, Reorder and both labeled journal entries.';
}

const journeys = { 'ishu-ai': { '': ishu }, bookwise: { '': bookwise, 'original/': originalBookwise },
  billsense: { '': billsense, 'original/': originalBillsense }, inventory: { '': inventory } };
const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const browser = await chromium.launch({ channel: process.env.ISHU_BROWSER || 'msedge', headless: true });
const projects = {};
try {
  for (const project of collection) {
    try {
      const routes = Object.entries(journeys[project.id]);
      const revision = await servedRevision(project, routes.map(([path]) => path));
      const targets = {};
      for (const [path, journey] of routes) {
        const url = rootUrl(project) + path;
        const checks = [];
        for (const viewport of viewports) {
          const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
          try {
            const page = await context.newPage();
            page.setDefaultTimeout(8_000);
            const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15_000 });
            assert.equal(response?.status(), 200, url);
            assert.equal(page.url(), url);
            assert.equal(response.request().redirectedFrom(), null);
            assert.equal(digest(await response.body()), revision.assets[path || './']);
            checks.push({ viewport, observation: await journey(page) });
          } finally {
            await context.close();
          }
        }
        const offline = await browser.newContext({ offline: true, serviceWorkers: 'block' });
        try {
          const page = await offline.newPage();
          await assert.rejects(page.goto(url, { timeout: 6_000 }), /ERR_INTERNET_DISCONNECTED/);
        } finally {
          await offline.close();
        }
        targets[path || './'] = { url, httpStatus: 200, redirected: false, checks,
          offline: 'fresh navigation requires a connection' };
      }
      projects[project.repository] = { ...revision, targets };
    } catch (error) {
      console.error(project.name + ': ' + error.message);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) {
    const checkedAt = new Date().toISOString();
    console.log(JSON.stringify({ checkedAt, providerRecordsChecked: pin?.providerRecordsChecked ?? checkedAt.slice(0, 10),
      browser: browser.version(), projects }, null, 2));
  }
} finally {
  await browser.close();
}
