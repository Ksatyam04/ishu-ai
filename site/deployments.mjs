import { earlierById } from './catalog.mjs';

export const pagesProjects = Object.freeze([
  earlierById['ishu-ai'], earlierById.bookwise, earlierById.billsense, earlierById.inventory,
]);
const pagesRepositories = new Map(pagesProjects.map(project => [project.id, project.repository]));

export function pagesLaunchUrl(project) {
  const repository = pagesRepositories.get(project.id);
  return repository && repository === (project.repository ?? project.id)
    ? 'https://ksatyam04.github.io/' + repository + '/'
    : null;
}

export function deploymentRecord(registry, project) {
  if (!pagesLaunchUrl(project)) return null;
  const key = project.repository ?? project.id;
  return registry?.schema === 2 && registry.projects && Object.hasOwn(registry.projects, key)
    ? registry.projects[key]
    : null;
}

export function approvedDeployment(registry, project) {
  const entry = deploymentRecord(registry, project);
  if (entry?.availability !== 'online') return null;
  const url = pagesLaunchUrl(project);
  return entry.provider === 'GitHub Pages' &&
    entry.status === (project.status ?? 'verified-live') && entry.url === url &&
    entry.originalUrl === (project.original ? url + 'original/' : null) &&
    entry.verifiedAt && entry.verifiedAt === registry.reviewReceipt
    ? entry
    : null;
}
