const http = require('node:http');
const fs = require('node:fs');
const { generate } = require('./generate');
const { replay } = require('./replay');
const port = Number(process.env.PORT || 4173);
let host;
let busy = false;
let drafting = false;
let publishing = false;
const { investigate, codexReview, validCase, configuredRepo, createIssue } = require('./investigation');
const { analyze, validRequest } = require('./vision');

const scripts = new Map([
  ['/tracker.js', '/public/tracker.js'],
  ['/assist.js', '/public/assist.js'],
  ['/encoder.js', '/public/encoder.js'],
  ['/capture.js', '/public/capture.js'],
  ['/muxer.js', '/node_modules/webm-muxer/build/webm-muxer.js']
]);

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reject = status => res.writeHead(status).end();
  if (req.headers.host !== host) return reject(403);
  if (req.method === 'GET' && req.url === '/example.webm') {
    res.setHeader('Content-Type', 'video/webm');
    return res.end(fs.readFileSync(__dirname + '/examples/checkout.webm'));
  }
  if (req.method === 'GET' && req.url === '/tracker.css') {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    return res.end(fs.readFileSync(__dirname + '/public/tracker.css'));
  }
  if (req.method === 'GET' && req.url === '/settings') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ repository: configuredRepo() }));
  }
  if (req.url === '/favicon.ico') return reject(204);
  if (req.method === 'GET' && scripts.has(req.url)) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    return res.end(fs.readFileSync(__dirname + scripts.get(req.url)));
  }
  if (req.method === 'GET' && ['/', '/store.html?before'].includes(req.url)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    return res.end(fs.readFileSync(__dirname + '/public/' +
      (req.url === '/' ? 'index.html' : 'store.html')));
  }
  if (req.method !== 'POST' || !['/verify', '/analyze', '/investigate', '/codex', '/issue'].includes(req.url) ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json') return reject(403);
  const vision = req.url === '/analyze';
  let body = '';
  req.setEncoding('utf8');
  try {
    for await (const chunk of req) {
      body += chunk;
      if (body.length > (vision ? 3010000 : req.url === '/verify' ? 2048 : 96000)) return reject(413);
    }
  } catch { return reject(400); }
  if (['/investigate', '/codex', '/issue'].includes(req.url)) {
    let data;
    try { data = JSON.parse(body); } catch { return reject(400); }
    const issue = req.url === '/issue';
    const codex = req.url === '/codex';
    if (!issue && (!validCase(data) || (codex && (!data.code.trim() || data.confirm !== true)))) return reject(400);
    if (issue && !configuredRepo()) return reject(403);
    if (issue ? publishing : drafting) return reject(409);
    if (issue) publishing = true;
    else drafting = true;
    try {
      const result = await (issue ? createIssue(data) : codex ? codexReview(data) : investigate(data));
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(result));
    } catch { reject(503); } finally {
      if (issue) publishing = false;
      else drafting = false;
    }
    return;
  }
  if (vision) {
    if (drafting) return reject(409);
    let payload;
    try { payload = JSON.parse(body); } catch { return reject(400); }
    if (!validRequest(payload)) return reject(400);
    drafting = true;
    try {
      const draft = await analyze(payload);
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(draft));
    } catch { reject(503); } finally { drafting = false; }
    return;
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
});
server.listen(port, '127.0.0.1', () => {
  host = '127.0.0.1:' + server.address().port;
  console.log('http://' + host);
});
