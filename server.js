const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000, KEY = process.env.SAFE_BROWSING_KEY;
const FILES = { '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'], '/live.js': ['live.js', 'text/javascript'] };
let db = { first: { n: 0, sum: 0 }, later: { n: 0, sum: 0 }, reports: [] };
try { db = JSON.parse(fs.readFileSync('data.json')); } catch {}
const clients = new Set(), hits = new Map(), cache = new Map();
setInterval(() => hits.clear(), 60000);

const message = () => `data: ${JSON.stringify({ ...db, online: clients.size })}\n\n`;
const broadcast = () => clients.forEach(c => c.write(message()));
const persist = () => fs.writeFile('data.json', JSON.stringify(db), e => e && console.error(e));
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

async function reputation(url) {
  if (!KEY) return { status: 'off' };
  const old = cache.get(url);
  if (old && old.until > Date.now()) return old.value;
  const q = new URLSearchParams({ key: KEY, urls: url });
  const r = await fetch('https://safebrowsing.googleapis.com/v5alpha1/urls:search?' + q, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return { status: 'error' };
  const d = await r.json();
  const value = { status: d.threats?.length ? 'listed' : 'unlisted' };
  cache.set(url, { value, until: Date.now() + (parseFloat(d.cacheDuration) || 0) * 1000 });
  return value;
}

http.createServer((req, res) => {
  const file = FILES[req.url.split('?')[0]];
  if (req.method === 'GET' && file) {
    res.writeHead(200, { 'Content-Type': file[1] + '; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, file[0])).pipe(res);
  }
  if (req.url === '/api/live') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    clients.add(res); broadcast();
    return req.on('close', () => { clients.delete(res); broadcast(); });
  }
  if (req.method !== 'POST') return send(res, 404, { error: 'Not found' });
  const ip = req.socket.remoteAddress;
  hits.set(ip, (hits.get(ip) || 0) + 1);
  if (hits.get(ip) > 120) return send(res, 429, { error: 'Too many requests' });
  let body = '';
  req.on('data', c => { body += c; if (body.length > 3000) req.destroy(); });
  req.on('end', async () => {
    try {
      const d = JSON.parse(body);
      if (req.url === '/api/check') return send(res, 200, await reputation(String(d.url)));
      if (req.url === '/api/score' && Number.isInteger(d.score) && d.score >= 0 && d.score <= 8) {
        const group = d.first ? db.first : db.later;
        group.n++; group.sum += d.score;
      } else if (req.url === '/api/report' && /^[a-z0-9.-]{4,100}$/.test(d.host) && ['SMS', 'Email', 'WhatsApp', 'Call', 'Website'].includes(d.type)) {
        db.reports = [{ host: d.host, type: d.type, at: Date.now() }, ...db.reports].slice(0, 20);
      } else return send(res, 400, { error: 'Invalid data' });
      persist(); broadcast(); send(res, 200, { ok: true });
    } catch { send(res, 400, { error: 'Request failed' }); }
  });
}).listen(PORT, () => console.log(`PhishGuard running at http://localhost:${PORT}`));
