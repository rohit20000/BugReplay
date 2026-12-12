const http = require('node:http');
const fs = require('node:fs');
const { generate } = require('./generate');
const { replay } = require('./replay');
const port = Number(process.env.PORT || 4173);
const host = '127.0.0.1:' + port;
let busy = false;

http.createServer(async (req, res) => {
  const reject = status => res.writeHead(status).end();
  if (req.headers.host !== host) return reject(403);
  if (req.method === 'GET' && ['/', '/store.html?before'].includes(req.url)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    return res.end(fs.readFileSync(__dirname + '/public/' +
      (req.url === '/' ? 'index.html' : 'store.html')));
  }
  if (req.method !== 'POST' || req.url !== '/verify' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json') return reject(403);
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2048) return reject(413);
  }
  let steps, expected, source;
  try {
    ({ steps, expected } = JSON.parse(body));
    source = generate(steps, expected);
  } catch { return reject(400); }
  if (busy) return reject(409);
  busy = true;
  try {
    const before = await replay(steps, true);
    const after = await replay(steps, false);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ before, after, source }));
  } catch (error) {
    console.error(error.message);
    reject(500);
  } finally { busy = false; }
}).listen(port, '127.0.0.1', () => console.log('http://' + host));
