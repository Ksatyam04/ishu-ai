import assert from 'node:assert/strict';
import { earlierProjects, owner, projects, selfProject } from '../site/catalog.mjs';
import { approvedDeployment, pagesLaunchUrl } from '../site/deployments.mjs';

const sha = /^[0-9a-f]{64}$/;
const revision = /^[0-9a-f]{40}$/;
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const unverifiedFields = new Set([
  'name', 'category', 'status', 'url', 'source', 'availability', 'previousVerifiedUrl', 'originalUrl',
]);

function verifyTarget(review, route, url) {
  const target = review.targets?.[route];
  assert.equal(target?.url, url, 'Reviewed target must match the launch URL.');
  assert.equal(target.httpStatus, 200);
  assert.equal(target.redirected, false);
  assert.match(review.assets?.[route] ?? '', sha, 'Reviewed HTML digest is missing.');
  assert.equal(target.offline, 'fresh navigation requires a connection');
  assert.deepEqual(target.checks.map(check => check.viewport), [
    { width: 1440, height: 900 }, { width: 390, height: 844 },
  ]);
  assert.ok(target.checks.every(check => typeof check.observation === 'string' && check.observation.trim()));
}

export function validateDeployments(registry, review) {
  const catalog = [...projects, ...earlierProjects, selfProject];
  const keys = catalog.map(project => project.repository ?? project.id);
  assert.equal(registry.schema, 2);
  assert.deepEqual(Object.keys(registry).sort(), ['projects', 'reviewReceipt', 'schema'],
    'Unrecognized deployment registry fields.');
  assert.match(review.checkedAt, instant);
  assert.ok(Number.isFinite(Date.parse(review.checkedAt)));
  assert.equal(registry.reviewReceipt, review.checkedAt);
  assert.deepEqual(Object.keys(registry.projects).sort(), [...keys].sort());
  const measured = [];
  for (const project of catalog) {
    const key = project.repository ?? project.id;
    const entry = registry.projects[key];
    const receipt = review.projects[key];
    const label = project.name + ' deployment';
    const exact = pagesLaunchUrl(project);
    assert.ok(exact || entry.availability === 'unverified',
      'No supported deployment receipt for ' + project.name);
    assert.ok(entry.previousVerifiedUrl === null || entry.previousVerifiedUrl === exact, label);
    if (entry.availability !== 'online') {
      assert.equal(entry.url, null, label);
      assert.equal(entry.originalUrl, null, label);
      if (entry.availability === 'offline') {
        assert.equal(entry.status, 'offline', label);
        assert.equal(receipt?.offlineUrl, exact, label);
        assert.ok(receipt.observation?.trim(), label);
        measured.push(key);
      } else {
        assert.equal(entry.availability, 'unverified', label);
        assert.equal(entry.status, 'in-development', label);
        assert.equal(entry.source, 'https://github.com/' + owner + '/' + key, label);
        assert.ok(Object.keys(entry).every(field => unverifiedFields.has(field)),
          'Unverified deployment includes launch metadata: ' + project.name);
        assert.ok(entry.name === project.name && typeof entry.category === 'string' &&
          /^[A-Za-z ]{1,32}$/.test(entry.category), 'Invalid unverified deployment labels: ' + project.name);
      }
      continue;
    }
    measured.push(key);
    assert.ok(approvedDeployment(registry, project), 'Invalid launch target for ' + label);
    assert.match(entry.version, revision);
    assert.equal(receipt?.revision, entry.version, 'Reviewed revision must match the registry.');
    assert.equal(entry.source, 'https://github.com/' + owner + '/' + key + '/tree/' + entry.version,
      'Reviewed release source must match the repository and revision.');
    assert.ok(Number.isSafeInteger(receipt.deploymentId) && receipt.deploymentId > 0, label);
    verifyTarget(receipt, './', entry.url);
    if (project.original) verifyTarget(receipt, 'original/', entry.originalUrl);
  }
  assert.deepEqual(Object.keys(review.projects).sort(), measured.sort(), 'Receipt contains an unlisted deployment.');
}
