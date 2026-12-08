import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { previews } from '../site/project-evidence.mjs';

const files = new Set(['index.html', 'styles.css', 'mark.svg', 'app.mjs', 'intelligence.mjs',
  'catalog.mjs', 'profile.mjs', 'speech.mjs', 'state.mjs', 'core.mjs', 'sound.mjs', 'project-evidence.mjs', 'deployments.mjs',
  'knowledge/live-project-registry.json', 'knowledge/snapshot.json', 'knowledge/public-profile.json', 'media/ishu-welcome.ogg',
  ...Object.values(previews).map(image => image.path)]);
const types = { '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg' };
const port = Number(process.env.ISHU_PREVIEW_PORT || 5105);
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname.replace(/^\/(?:ishu-ai\/)?/, '') || 'index.html';
  if (!files.has(path) || !['GET', 'HEAD'].includes(request.method)) { response.writeHead(404).end(); return; }
  try {
    const data = await readFile(new URL('../dist/' + path, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[extname(path)], 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(port, '127.0.0.1', () => console.log('ISHU http://127.0.0.1:' + port + '/ishu-ai/'));
