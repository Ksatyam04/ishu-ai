import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { owner, projects, selfProject } from '../site/catalog.mjs';

const file = path => fileURLToPath(new URL(path, import.meta.url));
const allowedChecks = new Set(['doctor', 'backend-unit', 'project-test', 'project-smoke',
  'project-verify', 'npm-test', 'npm-build', 'frontend-test', 'frontend-build']);
const names = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;
const sha = /^[a-f\d]{40}$/;
const date = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const languageName = /^[A-Za-z+# .-]{1,25}$/;
class SyncError extends Error {}
const json = async (path, fallback) => {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
};

function ownedPublic(repo) {
  return typeof repo?.owner?.login === 'string' && repo.owner.login.toLowerCase() === owner.toLowerCase() &&
    repo.private === false &&
    repo.visibility === 'public' && Number.isSafeInteger(repo.id) && repo.id > 0 && typeof repo.name === 'string' &&
    names.test(repo.name);
}

function excluded(repo, config) {
  const name = repo.name.toLowerCase();
  return repo.id === 1136151240 || /^globerra(?:[._-]|$)/i.test(name) ||
    config.excluded.some(candidate => candidate.toLowerCase() === name) ||
    Object.entries(config.repositoryIds ?? {}).some(([candidate, id]) =>
      (candidate.toLowerCase() === name) !== (id === repo.id));
}

function disposition(repo, config, flagship) {
  if (excluded(repo, config)) return 'excluded';
  const name = repo.name.toLowerCase();
  const reviewedEarlier = config.earlier.some(candidate => candidate.toLowerCase() === name);
  const forkRationale = config.forks?.[repo.id];
  if (repo.fork && !(reviewedEarlier && typeof forkRationale === 'string' && forkRationale.trim())) {
    return 'fork-pending-review';
  }
  if (name === owner.toLowerCase()) return 'profile-metadata';
  if (name === selfProject.repository) return 'self-project';
  if (flagship && config.approved.includes(flagship.id)) return 'flagship-evidence';
  if (repo.size === 0) return 'empty-source';
  return reviewedEarlier ? 'reviewed-source' : 'pending-source-review';
}

export function classify(repo, languages = {}) {
  const tags = [...(repo.topics ?? []), ...Object.keys(languages)].join(' ').toLowerCase();
  if (/machine.learning|tensorflow|pytorch|scikit/.test(tags)) return 'Machine learning';
  if (/llm|rag|artificial.intelligence|semantic.search/.test(tags)) return 'AI engineering';
  if (/data.analysis|dashboard|jupyter/.test(tags)) return 'Data analytics';
  if (/arduino|esp32|verilog|vhdl/.test(tags)) return 'Electronics';
  if (/react|vue|typescript|javascript|html/.test(tags)) return 'Web engineering';
  if (/python|fastapi|postgresql|java|go/.test(tags)) return 'Software engineering';
  return 'Other projects';
}

export function verifiedChecks(markdown) {
  const result = new Set();
  for (const match of markdown.matchAll(/^\|\s*([a-z-]+)\s*\|\s*0\s*\|\s*$/gm)) {
    if (allowedChecks.has(match[1])) result.add(match[1]);
  }
  return [...result];
}

export function createClient(cache = {}, doFetch = fetch, nextCache = cache) {
  return async function get(path, optional = false, select = data => data, format = '1') {
    if (!/^\/(?:users\/Ksatyam04\/repos\?|repos\/Ksatyam04\/[\w.-]+\/)/.test(path)) throw new Error('Unapproved API route.');
    const entry = cache[path];
    const cached = !entry?.format || entry.format === format ? entry : undefined;
    const remember = (data, etag) => {
      if (Object.keys(nextCache).length < 128 || Object.hasOwn(nextCache, path)) {
        nextCache[path] = { etag, data, format };
      }
      return data;
    };
    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'ISHU-Public-Snapshot',
      'X-GitHub-Api-Version': '2022-11-28' };
    // Anonymous evidence requests cannot read a repository that went private after discovery.
    if (path.startsWith('/users/') && process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
    if (cached?.etag) headers['If-None-Match'] = cached.etag;
    const response = await doFetch('https://api.github.com' + path, {
      headers, redirect: 'error', signal: AbortSignal.timeout(12000),
    }).catch(() => { throw new SyncError('The GitHub API is unavailable.'); });
    if (response.status === 304 && cached) {
      return remember(cached.format ? cached.data : select(cached.data, response.headers), cached.etag);
    }
    if (response.status === 404 && optional) return null;
    if (response.status === 403 || response.status === 429) throw new SyncError('GitHub did not permit another synchronization request.');
    if (!response.ok) throw new SyncError('GitHub returned ' + response.status + '.');
    const raw = await response.text().catch(() => { throw new SyncError('The GitHub response was interrupted.'); });
    if (raw.length > 4_000_000) throw new SyncError('Public GitHub response exceeded the snapshot budget.');
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new SyncError('GitHub returned invalid JSON.'); }
    return remember(select(data, response.headers), response.headers.get('etag'));
  };
}

async function commitJSON(path, data) {
  await mkdir(dirname(path), { recursive: true });
  const staging = path + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(staging, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    await rename(staging, path);
  } finally {
    await rm(staging, { force: true });
  }
}

function contents(response) {
  if (response?.encoding !== 'base64' || typeof response.content !== 'string' || response.size > 100_000) return '';
  return Buffer.from(response.content, 'base64').toString('utf8');
}

function inventoryPage(rows, headers) {
  if (!Array.isArray(rows) || rows.length > 100) throw new SyncError('Invalid GitHub inventory.');
  const links = headers?.get('link');
  const next = links ? /;\s*rel="next"/i.test(links) : rows.length === 100;
  // Retain page cardinality after filtering so the receipt accounts for every response row.
  const repositories = rows.map(repo => {
    if (!ownedPublic(repo)) return null;
    if (typeof repo.archived !== 'boolean' || typeof repo.fork !== 'boolean' ||
        !Number.isSafeInteger(repo.size) || repo.size < 0) throw new SyncError('Invalid GitHub repository status.');
    // The owner exclusion only needs enough metadata to account for its identity.
    if (repo.id === 1136151240 || /^globerra(?:[._-]|$)/i.test(repo.name)) {
      return { id: repo.id, name: repo.name, archived: repo.archived, fork: repo.fork };
    }
    const topics = Array.isArray(repo.topics)
      ? repo.topics.filter(topic => typeof topic === 'string' && /^[a-z\d-]{1,50}$/.test(topic)).slice(0, 20)
      : [];
    const language = typeof repo.language === 'string' && languageName.test(repo.language) ? repo.language : '';
    return {
      id: repo.id, name: repo.name, fork: repo.fork, archived: repo.archived, size: repo.size,
      default_branch: typeof repo.default_branch === 'string' && repo.default_branch.length <= 255 ? repo.default_branch : null,
      pushed_at: date.test(repo.pushed_at ?? '') ? repo.pushed_at : null,
      topics, candidateCategory: classify({ topics }, { [language]: 1 }),
    };
  });
  return { repositories, next };
}

async function discover(request) {
  const repositories = new Map();
  const idsByName = new Map();
  const pages = [];
  for (let page = 1; page <= 10; page++) {
    const path = '/users/' + owner + '/repos?type=owner&sort=full_name&direction=asc&per_page=100&page=' + page;
    const batch = await request(path, false, inventoryPage, 'inventory:2');
    for (const repo of batch.repositories) {
      if (!repo) continue;
      const name = repo.name.toLowerCase();
      const known = repositories.get(repo.id);
      if ((known && JSON.stringify(known) !== JSON.stringify(repo)) ||
          (idsByName.has(name) && idsByName.get(name) !== repo.id)) {
        throw new SyncError('GitHub repository identity changed during pagination.');
      }
      repositories.set(repo.id, repo);
      idsByName.set(name, repo.id);
    }
    pages.push({ page, next: batch.next ? page + 1 : null, rows: batch.repositories.length });
    if (!batch.next) return { repositories, pages };
  }
  throw new SyncError('Public repository discovery reached its page budget before the terminal page.');
}

function revisions(commit) {
  if (!sha.test(commit?.sha) || !sha.test(commit?.commit?.tree?.sha)) {
    throw new SyncError('Unexpected public GitHub commit.');
  }
  return { commit: commit.sha, tree: commit.commit.tree.sha };
}

function publicLanguages(languages) {
  if (!languages || typeof languages !== 'object' || Array.isArray(languages)) {
    throw new SyncError('Invalid GitHub language summary.');
  }
  return Object.keys(languages).filter(language => languageName.test(language)).slice(0, 12);
}

export async function synchronize(output, cacheFile) {
  const config = await json(file('../approval.json'));
  const cache = {};
  const request = createClient(await json(cacheFile, {}), fetch, cache);
  const { repositories, pages } = await discover(request);
  const content = { schema: 1, asOf: new Date().toISOString(), projects: {}, earlier: [], collection: [] };
  const inventory = [];
  const review = [];
  for (const repo of repositories.values()) {
    const project = projects.find(item => item.id === repo.name.toLowerCase());
    const status = disposition(repo, config, project);
    const identity = { id: repo.id, name: repo.name, archived: repo.archived, fork: repo.fork };
    inventory.push({ ...identity, disposition: status });
    if (status === 'excluded' || status === 'profile-metadata') continue;
    if (['fork-pending-review', 'empty-source', 'pending-source-review'].includes(status)) {
      review.push({ id: repo.name, repositoryId: repo.id, candidateCategory: repo.candidateCategory, disposition: status });
    }
    if (status === 'fork-pending-review') continue;
    content.collection.push({ ...identity, visibility: 'public', ...(repo.size === 0 && { empty: true }) });
    if (status !== 'flagship-evidence' && status !== 'reviewed-source') {
      continue;
    }
    const route = '/repos/' + owner + '/' + encodeURIComponent(repo.name);
    if (!repo.default_branch) throw new SyncError('An approved public repository has no default branch.');
    const revision = await request(route + '/commits/' + encodeURIComponent(repo.default_branch), false, revisions);
    const updated = repo.pushed_at;
    const languages = await request(route + '/languages', false, publicLanguages);
    if (status === 'reviewed-source') {
      const area = classify(repo, Object.fromEntries(languages.map(name => [name, 1])));
      content.earlier.push({ id: repo.name, area, commit: revision.commit, updated });
      continue;
    }
    const paths = [...project.code, 'docs/architecture.md', 'docs/test-results.md'];
    const tree = await request(route + '/git/trees/' + revision.tree + '?recursive=1', false,
      data => {
        if (data?.truncated !== false || !Array.isArray(data.tree)) {
          throw new SyncError('Incomplete GitHub source tree.');
        }
        return data.tree.filter(item => item?.type === 'blob' && paths.includes(item.path)).map(item => item.path);
      }, 'tree:2:' + JSON.stringify(paths));
    const available = new Set(tree);
    const report = available.has('docs/test-results.md');
    const [checks, readmeSha256, ci, releasePublished] = await Promise.all([
      report ? request(route + '/contents/docs/test-results.md?ref=' + revision.commit, true,
        data => verifiedChecks(contents(data))) : null,
      request(route + '/readme?ref=' + revision.commit, true, data => {
        const readme = contents(data);
        return readme ? createHash('sha256').update(readme).digest('hex') : null;
      }),
      request(route + '/actions/runs?head_sha=' + revision.commit + '&per_page=10', true, data =>
        data.workflow_runs?.some(run => run.head_sha === revision.commit && run.conclusion === 'success') ?? false),
      request(route + '/releases/latest', true, data => Boolean(data.published_at)),
    ]);
    content.projects[project.id] = {
      commit: revision.commit, updated,
      stage: checks?.length || ci ? 'In development · public verification recorded' : 'In development',
      report, checks: checks ?? [], ci: ci ?? false, files: project.code.filter(path => available.has(path)),
      languages, designDiagram: available.has('docs/architecture.md'), releasePublished: releasePublished ?? false,
      readmeSha256,
    };
  }
  if (projects.some(project => !content.projects[project.id])) throw new SyncError('A flagship is missing from the validated public inventory.');
  await commitJSON(cacheFile, cache);
  await commitJSON(join(dirname(cacheFile), 'review.json'), review);
  await commitJSON(join(dirname(cacheFile), 'inventory.json'), { owner, asOf: content.asOf, pages, repositories: inventory });
  await commitJSON(output, content);
  return { pages: pages.length, publicRepositories: inventory.length, listed: content.collection.length,
    approved: Object.keys(content.projects).length, earlier: content.earlier.length, review: review.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2] || file('../site/knowledge/snapshot.json');
  try {
    const result = await synchronize(output, file('../.cache/github.json'));
    console.log('Public GitHub snapshot refreshed.', result);
  } catch (error) {
    console.error('Synchronization failed. The previous public snapshot was preserved.',
      error instanceof SyncError ? error.message : 'Unable to complete snapshot processing.');
    process.exitCode = 1;
  }
}
