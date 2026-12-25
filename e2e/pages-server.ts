// Serves the built demo the way GitHub Pages does: from a folder, with 404.html for unknown addresses.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const [folder = '', base = '/', port = '0'] = process.argv.slice(2);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

http
  .createServer((req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    const name = pathname.startsWith(base) ? path.normalize(pathname.slice(base.length)) || 'index.html' : '';
    const file = path.join(folder, name === '.' ? 'index.html' : name);
    const found = name !== '' && file.startsWith(folder) && fs.existsSync(file) && fs.statSync(file).isFile();
    const served = found ? file : path.join(folder, '404.html');
    res.writeHead(found ? 200 : 404, { 'Content-Type': TYPES[path.extname(served)] ?? 'text/plain' });
    fs.createReadStream(served).pipe(res);
  })
  .listen(Number(port));
