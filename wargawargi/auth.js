// Memeriksa token login Google (OpenID Connect) langsung dengan kunci publik Google.
const crypto = require('node:crypto');
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
const part = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
function googleVerifier(clientId, { getKeys, now = Date.now } = {}) {
  let keys = [], until = 0;
  const load = getKeys || (async () => { const r = await fetch(CERTS); if (!r.ok) throw new Error('kunci Google tidak bisa diambil'); return (await r.json()).keys; });
  return async token => {
    const p = String(token).split('.'); if (p.length !== 3) throw new Error('token tidak valid'); const head = part(p[0]), body = part(p[1]);
    if (head.alg !== 'RS256') throw new Error('algoritma tidak didukung');
    if (now() > until || !keys.some(k => k.kid === head.kid)) { keys = await load(); until = now() + 36e5; }
    const k = keys.find(q => q.kid === head.kid); if (!k) throw new Error('kunci tidak dikenal');
    if (!crypto.verify('RSA-SHA256', Buffer.from(p[0] + '.' + p[1]), crypto.createPublicKey({ key: k, format: 'jwk' }), Buffer.from(p[2], 'base64url'))) throw new Error('tanda tangan salah');
    if (body.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss) || !(body.exp * 1000 > now()) || !body.sub) throw new Error('token ditolak');
    return { sub: body.sub, email: body.email_verified ? String(body.email) : '' };
  };
}
module.exports = { googleVerifier };
