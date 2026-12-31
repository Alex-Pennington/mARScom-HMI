// node dev/standin/server.js [port]: serves the stand-in page with mARScom's own security policy.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const CSP = ["default-src 'self'", "connect-src ws://127.0.0.1:4101 'self'", "font-src 'self'", "img-src 'self' data:", "style-src 'self'",
  "script-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
const TYPES = { 'index.html': 'text/html', 'standin.js': 'text/javascript', 'standin.css': 'text/css' };

export function serve(port) {
  const server = createServer(async (req, res) => {
    const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    if (!Object.hasOwn(TYPES, name)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[name], 'Content-Security-Policy': CSP });
    res.end(await readFile(new URL(name, import.meta.url)));
  });
  return new Promise((resolve, reject) => { server.on('error', reject); server.listen(port, '127.0.0.1', () => resolve(server)); });
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const port = Number(process.argv[2] ?? 4101);
  await serve(port);
  console.log(`stand-in on http://127.0.0.1:${port}/`);
}
