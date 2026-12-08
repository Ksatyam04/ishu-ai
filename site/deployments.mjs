export function deploymentRecord(registry, project) {
  const key = project.repository ?? project.id;
  return registry?.schema === 2 && registry.projects && Object.hasOwn(registry.projects, key)
    ? registry.projects[key]
    : null;
}

export function approvedDeployment(registry, project) {
  const entry = deploymentRecord(registry, project);
  const url = 'https://ksatyam04.github.io/' + (project.repository ?? project.id) + '/';
  return entry?.availability === 'online' && entry.provider === 'GitHub Pages' &&
    entry.status === (project.status ?? 'verified-live') && entry.url === url &&
    entry.originalUrl === (project.original ? url + 'original/' : null) &&
    entry.verifiedAt && entry.verifiedAt === registry.reviewReceipt
    ? entry
    : null;
}
