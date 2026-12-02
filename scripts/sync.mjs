import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { owner, projects } from '../site/catalog.mjs';

const file = path => fileURLToPath(new URL(path, import.meta.url));
const allowedChecks = new Set(['doctor', 'backend-unit', 'project-test', 'project-smoke',
  'project-verify', 'npm-test', 'npm-build', 'frontend-test', 'frontend-build']);
const names = /^[a-zA-Z0-9_.-]{1,100}$/;
const sha = /^[a-f\d]{40}$/;
const json = async (path, fallback) => {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
};

export function eligible(repo, excludes) {
  return repo && repo.owner?.login === owner && repo.private === false && !repo.fork &&
    !repo.archived && repo.size > 0 && names.test(repo.name) && !excludes.includes(repo.name) &&
    repo.id !== 1136151240 && !/^globerra(?:[._-]|$)/i.test(repo.name);
}

export function publicCollection(rows) {
  const ids = new Set();
  return rows.flatMap(repo => {
    if (!repo || repo.owner?.login?.toLowerCase() !== owner.toLowerCase() || repo.private !== false ||
        repo.visibility !== 'public' || !Number.isSafeInteger(repo.id) || ids.has(repo.id) ||
        repo.id === 1136151240 || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(repo.name) ||
        /^globerra(?:[._-]|$)/i.test(repo.name) || repo.name.toLowerCase() === owner.toLowerCase()) return [];
    ids.add(repo.id);
    return [{ id: repo.id, name: repo.name, visibility: 'public' }];
  });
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

export function createClient(cache = {}, doFetch = fetch) {
  return async function get(path, optional = false) {
    if (!/^\/(?:users\/Ksatyam04\/repos\?|repos\/Ksatyam04\/[\w.-]+\/)/.test(path)) throw new Error('Unapproved API route.');
    const cached = cache[path];
    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'ISHU-Public-Snapshot',
      'X-GitHub-Api-Version': '2022-11-28' };
    if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
    if (cached?.etag) headers['If-None-Match'] = cached.etag;
    const response = await doFetch('https://api.github.com' + path, {
      headers, redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if (response.status === 304 && cached) return cached.data;
    if (response.status === 404 && optional) return null;
    if (response.status === 403 || response.status === 429) throw new Error('GitHub did not permit another synchronization request.');
    if (!response.ok) throw new Error('GitHub returned ' + response.status + '.');
    const raw = await response.text();
    if (raw.length > 4_000_000) throw new Error('Public GitHub response exceeded the snapshot budget.');
    const data = JSON.parse(raw);
    if (Object.keys(cache).length < 128 || cached) {
      cache[path] = { etag: response.headers.get('etag'), data };
    }
    return data;
  };
}

async function commitJSON(path, data) {
  await mkdir(dirname(path), { recursive: true });
  const staging = path + '.tmp';
  await writeFile(staging, JSON.stringify(data, null, 2) + '\n');
  await rename(staging, path);
}

function contents(response) {
  if (response?.encoding !== 'base64' || typeof response.content !== 'string' || response.size > 100_000) return '';
  return Buffer.from(response.content, 'base64').toString('utf8');
}

export async function synchronize(output, cacheFile) {
  const config = await json(file('../approval.json'));
  const previous = await json(output, { projects: {} });
  const cache = await json(cacheFile, {});
  const request = createClient(cache);
  const inventory = [];
  const collectionRows = [];
  let terminalPage = false;
  for (let page = 1; page <= 10; page++) {
    const rows = await request('/users/' + owner + '/repos?type=owner&per_page=100&page=' + page);
    if (!Array.isArray(rows)) throw new Error('Invalid GitHub inventory.');
    collectionRows.push(...rows);
    inventory.push(...rows.filter(repo => eligible(repo, config.excluded)));
    if (rows.length < 100) {
      terminalPage = true;
      break;
    }
  }
  if (!terminalPage) throw new Error('Public repository discovery reached its page budget before the terminal page.');
  const content = { schema: 1, asOf: new Date().toISOString(), projects: {}, earlier: [],
    collection: publicCollection(collectionRows) };
  for (const repo of inventory) {
    if (!config.approved.includes(repo.name) && !config.earlier.includes(repo.name)) continue;
    const route = '/repos/' + owner + '/' + encodeURIComponent(repo.name);
    const commit = await request(route + '/commits/' + encodeURIComponent(repo.default_branch));
    if (!sha.test(commit.sha) || !sha.test(commit.commit?.tree?.sha)) throw new Error('Unexpected public GitHub commit.');
    const project = projects.find(item => item.id === repo.name);
    const existing = previous.projects?.[repo.name];
    const updated = /^\d{4}-\d\d-\d\dT/.test(repo.pushed_at ?? '') ? repo.pushed_at : null;
    if (project && existing?.commit === commit.sha) {
      content.projects[repo.name] = { ...existing, updated };
      continue;
    }
    const [languages, tree] = await Promise.all([
      request(route + '/languages'), request(route + '/git/trees/' + commit.commit.tree.sha + '?recursive=1'),
    ]);
    const available = new Set(tree.tree?.filter(item => item.type === 'blob').map(item => item.path));
    if (!project) {
      content.earlier.push({ id: repo.name, area: classify(repo, languages), commit: commit.sha, updated });
      continue;
    }
    const report = available.has('docs/test-results.md');
    const evidence = report ? contents(await request(route + '/contents/docs/test-results.md?ref=' + commit.sha, true)) : '';
    const readme = contents(await request(route + '/readme?ref=' + commit.sha, true));
    const workflow = await request(route + '/actions/runs?head_sha=' + commit.sha + '&per_page=10', true);
    const release = await request(route + '/releases/latest', true);
    const checks = verifiedChecks(evidence);
    const ci = workflow?.workflow_runs?.some(run => run.head_sha === commit.sha && run.conclusion === 'success') ?? false;
    content.projects[repo.name] = {
      commit: commit.sha, updated, stage: checks.length || ci ? 'In development · public verification recorded' : 'In development',
      report, checks, ci, files: project.code.filter(path => available.has(path)),
      languages: Object.keys(languages).filter(language => /^[A-Za-z+# .-]{1,25}$/.test(language)).slice(0, 12),
      designDiagram: available.has('docs/architecture.md'), releasePublished: Boolean(release?.published_at),
      readmeSha256: readme ? createHash('sha256').update(readme).digest('hex') : null,
    };
  }
  if (projects.some(project => !content.projects[project.id])) throw new Error('A flagship is missing from the validated public inventory.');
  const review = inventory.filter(repo => !config.approved.includes(repo.name) && !config.earlier.includes(repo.name))
    .map(repo => ({ id: repo.name, candidateCategory: classify(repo, { [repo.language || '']: 1 }) }));
  await commitJSON(output, content);
  await commitJSON(cacheFile, cache);
  await commitJSON(file('../.cache/review.json'), review);
  return { approved: Object.keys(content.projects).length, review: review.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2] || file('../site/knowledge/snapshot.json');
  try {
    const result = await synchronize(output, file('../.cache/github.json'));
    console.log('Public GitHub snapshot refreshed.', result);
  } catch (error) {
    console.error('Synchronization failed. The previous public snapshot was preserved.', error.message);
    process.exitCode = 1;
  }
}
