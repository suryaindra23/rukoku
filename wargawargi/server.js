const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { World } = require('./shared/world.js'), { googleVerifier } = require('./auth.js');

const env = process.env, PORT = env.PORT || 3000;
const DATA = path.join(env.DATA_DIR || path.join(__dirname, 'data'), 'desa.json');
let saved = null;
if (fs.existsSync(DATA)) saved = JSON.parse(fs.readFileSync(DATA, 'utf8')); // file rusak = berhenti, jangan menimpa data warga
const world = new World(saved, {
  newId: () => crypto.randomBytes(24).toString('base64url'),
  votesNeeded: Number(env.VOTES_NEEDED) || 5, buildCost: Number(env.BUILD_COST) || 100,
  adminKey: env.ADMIN_KEY || '', adminEmails: (env.ADMIN_EMAILS || '').split(',').map(s => s.trim()),
  googleId: env.GOOGLE_CLIENT_ID || '', verifyGoogle: env.GOOGLE_CLIENT_ID ? googleVerifier(env.GOOGLE_CLIENT_ID) : null, blockedWords: (env.BLOCKED_WORDS || '').split(',').map(s => s.trim())
});
function save() {
  if (!world.dirty) return;
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.writeFileSync(DATA + '.tmp', JSON.stringify(world.s)); fs.renameSync(DATA + '.tmp', DATA); world.dirty = false;
}

const JS = 'text/javascript', FILES = { '/': ['public/index.html', 'text/html'], '/style.css': ['public/style.css', 'text/css'], '/map.js': ['shared/map.js', JS], '/data.js': ['shared/data.js', JS] };
for (const f of ['sound', 'art', 'app', 'hp', 'games']) FILES[`/${f}.js`] = [`public/${f}.js`, JS];
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, online: world.on.size })); }
  const f = Object.hasOwn(FILES, url) && FILES[url];
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Tidak ditemukan'); }
  fs.readFile(path.join(__dirname, f[0]), (e, buf) => {
    if (e) { res.writeHead(500); return res.end(); }
    res.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); res.end(buf);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, verifyClient: ({ origin, req }) => {
  if (!origin) return true;
  try { const h = new URL(origin).host; return h === req.headers.host || h === req.headers['x-forwarded-host']; } catch { return false; }
} });
wss.on('connection', ws => {
  const c = { send: m => ws.readyState === 1 && ws.bufferedAmount < 1e6 && ws.send(JSON.stringify(m)), close: () => ws.close() };
  let count = 0, since = Date.now(); ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    if (Date.now() - since > 1000) { since = Date.now(); count = 0; }
    if (++count > 40) return ws.close(1008, 'terlalu cepat');
    let m; try { m = JSON.parse(raw); } catch { return; }
    try { const r = world.handle(c, m); if (r && r.catch) r.catch(e => console.error('pesan gagal', m && m.t, e)); } catch (e) { console.error('pesan gagal', m && m.t, e); }
  });
  ws.on('close', () => world.leave(c)); ws.on('error', () => {});
});
setInterval(() => world.tick(), 50);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25e3);
setInterval(() => { try { save(); } catch (e) { console.error('gagal menyimpan', e); } }, 5000);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const p of world.on.values()) if (p.room === 'desa') p.r.pos = [p.x, p.y]; world.dirty = true; save(); process.exit(0); });
server.listen(PORT, () => console.log('Warga Wargi berjalan di port ' + PORT));
