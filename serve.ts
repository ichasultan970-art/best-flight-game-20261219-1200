// Langit Lentera — serve.ts
// Serves game/ on localhost so the game can be played and shot in a
// desktop browser. Usage: node serve.ts [--port 8124]
// Then open http://localhost:8124/ (or ?shot=start&seed=1 for a scene).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] ?? 8124);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    // Log screenshot scenes: handy when re-taking ?shot=... frames.
    if (url.searchParams.has('shot')) console.log(`shot ${url.searchParams.get('shot')} seed=${url.searchParams.get('seed') ?? 1}`);
    const path = decodeURIComponent(url.pathname);
    const file = join(here, 'game', path === '/' ? 'index.html' : path);
    if (!file.startsWith(join(here, 'game'))) { res.writeHead(403); res.end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}).listen(port, () => console.log(`Langit Lentera at http://localhost:${port}/`));
