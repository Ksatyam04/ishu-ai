import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';

const url = process.argv[2] ?? 'http://127.0.0.1:5117/ishu-ai/';
const base = new URL(url);
assert.ok(base.href === 'https://ksatyam04.github.io/ishu-ai/' ||
  (base.protocol === 'http:' && base.hostname === '127.0.0.1' && /^51\d{2}$/.test(base.port)));
const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({ channel: process.env.ISHU_BROWSER || 'msedge' });

try {
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: size, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'load' });
    const box = page.getByRole('textbox', { name: 'Ask ISHU a question' });
    const answer = page.locator('#response');
    const attribution = page.locator('#knowledge-source');
    const ask = async (question, expected) => {
      await box.fill(question);
      await box.press('Enter');
      assert.match(await answer.innerText(), expected, question);
    };

    await page.getByRole('button', { name: 'Experience and skills' }).click();
    assert.match(await answer.innerText(), /Edwin Incorporation.*Photonence.*Python.*PostgreSQL/);

    await ask('Who created you?', /ISHU.*portfolio assistant/);
    await ask('Are you an AI assistant?', /approved profile and public project evidence/);
    await ask('What did he get in AI lab?', /Artificial Intelligence Lab.*91\/100/);
    await ask('What are his 10th and 12th marks?', /77\.60%.*80\.40%/);
    await ask('Who is Satyam Kumar?', /early-career engineering graduate/i);
    await ask('What was his academic record?', /77\.60%.*80\.40%.*6\.98\/10.*69\.80%.*First Division/);
    assert.match(await attribution.innerText(), /CBSE.*consolidated grade sheet/);
    await page.locator('#scene-content').getByText(/77\.60%.*80\.40%.*6\.98/).waitFor();
    await ask('What was his mathematics score?', /84\/100.*78\/100/);
    await ask('What about machine learning?', /formal minor.*74\/100.*86\/100/);
    await ask('And deep learning?', /Supervised and Deep Learning.*91\/100/);
    await ask('Why did he choose software after electronics?', /formal minor.*reports later working/);
    await ask('How much did he score in Class 10?', /77\.60%.*main five/);
    await ask('What did he get in class 12 overall?', /80\.40%.*excluding Physical Education/);
    await ask('And his best five?', /82\.40%.*alternative/);
    await ask('And across all six subjects?', /79\.50%/);
    await ask('What was his maths score?', /78\/100/);
    await ask('What CGPA did he get at college?', /6\.98\/10.*69\.80%/);
    await ask('How many credits did he get?', /earned 196.*180 required/);
    await ask('Where did he complete his graduation?', /Maharaja Surajmal Institute of Technology/);
    await ask('What did he score in Supervised and Deep Learning?', /91\/100/);
    await ask('What was his roll number?', /Private details/);
    await ask('Does he have any work experience?', /four months.*Edwin Incorporation.*Photonence/);
    await ask('Only four months? Why?', /According to Satyam.*closed its Delhi branch/);
    assert.match(await attribution.innerText(), /Candidate-reported/);
    await ask('What did he work on there?', /reports exposure.*Employee Portal/);
    await ask('Was it a performance issue?', /no independently verified performance assessment/);
    await page.locator('#scene-content').getByText(/no independently verified performance assessment/).waitFor();
    await page.screenshot({ path: `test-results/profile-${size.width}.png` });
    await ask('Can I see something similar he built personally?', /OpsLedger.*EvidenceOS/);
    await page.getByRole('heading', { name: 'All projects', exact: true }).waitFor();

    await ask('What experience does Satyam have?', /four months.*Edwin Incorporation.*Photonence/);
    await ask('What skills did he use there?', /reported work exposure.*React.*PostgreSQL/);
    await ask('Tell me about his experience and skills', /Edwin Incorporation.*Photonence.*Python.*PostgreSQL/);
    assert.match(await attribution.innerText(), /Candidate-reported.*grade sheet/);
    await ask('Does he know Python?', /reports using Python.*CommerceIQ.*OpsLedger/);
    const evidenceLink = page.getByRole('link', { name: 'CommerceIQ source evidence' });
    assert.match(await evidenceLink.getAttribute('href'), /commerceiq\/blob\/[a-f0-9]{40}\/backend\/app\/ingestion\.py$/);

    await ask('What has he built?', /complete public collection/);
    await page.getByRole('heading', { name: 'All projects', exact: true }).waitFor();
    await ask('Tell me about BookWise', /fictional library/);
    await ask('What technologies does it use?', /Python.*Flask.*JavaScript/);
    await ask('Which algorithm does it use?', /collaborative filtering/);
    await ask('Open its demo', /verified demo/);
    const demo = page.getByRole('link', { name: 'Open BookWise static demo' });
    assert.equal(await demo.getAttribute('href'), 'https://ksatyam04.github.io/Book-wise-Book-recommender-system-/');
    if (base.protocol === 'https:' || process.env.ISHU_VERIFY_BOOKWISE_LAUNCH === '1') {
      assert.deepEqual(page.context().pages(), [page], 'A demo request must wait for visitor activation.');
      const [actual] = await Promise.all([page.waitForEvent('popup'), demo.press('Enter')]);
      try {
        await actual.getByRole('heading', { name: 'Reading index', exact: true }).waitFor();
        assert.equal(actual.url(), await demo.getAttribute('href'));
        await actual.locator('#query').fill('Mara Vale');
        await actual.locator('#catalog-count').getByText('2 books', { exact: true }).waitFor();
        await actual.locator('#catalog').getByRole('link', { name: 'Maps at Low Tide', exact: true }).click();
        await actual.getByRole('heading', { name: 'Readers of Maps at Low Tide' }).waitFor();
        assert.equal(await actual.locator('.recommendations li a').first().innerText(), 'The Weather Room');
      } finally {
        await actual.close();
      }
    }
    await ask('Can I actually use it?', /verified demo/);
    const comparedProjects = page.locator('.comparison-project').getByRole('heading');
    await ask('Now compare it with CommerceIQ', /BookWise.*CommerceIQ/);
    assert.deepEqual(await comparedProjects.allTextContents(), ['BookWise', 'CommerceIQ']);
    await ask('Compare Sentinel Signals with CommerceIQ', /Sentinel Signals.*CommerceIQ/);
    assert.deepEqual(await comparedProjects.allTextContents(), ['Sentinel Signals', 'CommerceIQ']);
    await ask('Compare CommerceIQ with the book recommender', /CommerceIQ.*BookWise/);
    assert.deepEqual(await comparedProjects.allTextContents(), ['CommerceIQ', 'BookWise']);
    await ask('Tell me about OpsLedger', /OpsLedger/);
    await page.getByRole('button', { name: 'What was tested?', exact: true }).click();
    const proof = page.locator('.answer-evidence');
    await proof.getByRole('heading', { name: 'What was tested', exact: true }).waitFor();
    assert.match(await proof.innerText(), /exact bytes, hashes and ambiguous JSON rejection/);
    assert.match(await proof.innerText(), /local approval and replay after a lost acknowledgment/);
    const tests = proof.getByRole('link', { name: 'Read the regression tests' });
    assert.match(await tests.getAttribute('href'), /opsledger\/blob\/[a-f0-9]{40}\/backend\/tests\/test_canonical\.py$/);
    await page.evaluate(axe);
    const proofIssues = await page.evaluate(() => window.axe.run());
    assert.deepEqual(proofIssues.violations.map(issue => issue.id), []);
    await page.screenshot({ path: 'test-results/evidence-' + size.width + '.png' });
    await ask('What are the limitations in EvidenceOS?', /document extraction.*separate retrieval and generation evaluations/);
    await proof.getByRole('heading', { name: 'Scope and limitations' }).waitFor();
    assert.match(await proof.getByRole('link', { name: 'Read the implementation' }).getAttribute('href'), /evidenceos\/blob\/[a-f0-9]{40}\//);
    await ask('Return to standby', /Standing by/);
    assert.equal(await page.locator('#scene').isVisible(), false);
    assert.deepEqual(errors, []);
    await page.evaluate(axe);
    const issues = await page.evaluate(() => window.axe.run());
    assert.deepEqual(issues.violations.map(issue => issue.id), []);
    await page.close();
    console.log(JSON.stringify({ viewport: size, academic: 'pass', employment: 'pass', demoContext: 'pass', detailedEvidence: 'pass', axeViolations: 0 }));
  }
} finally {
  await browser.close();
}
