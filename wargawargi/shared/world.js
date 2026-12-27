// Inti dunia: warga, koneksi, gerak, usulan, ekonomi. Berjalan di server; versi coba memakai file yang sama di browser.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const Peta = node ? require('./map.js') : root.Peta, D = node ? require('./data.js') : root.Data;
  const HEX = /^#[0-9a-f]{6}$/i, MIN = 60e3, DAY = 864e5;
  const clean = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const link = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' ? x.href.slice(0, 300) : ''; } catch { return ''; } };
  const ACT = {}, TICK = [], START = [], LEAVE = [];

  class World {
    constructor(state, opt = {}) {
      this.now = opt.now || Date.now; this.rand = opt.rand || Math.random;
      this.newId = opt.newId || (() => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join(''));
      this.votesNeeded = opt.votesNeeded || 5; this.buildCost = opt.buildCost || 100; this.adminKey = opt.adminKey || ''; this.admins = (opt.adminEmails || []).map(e => e.toLowerCase()).filter(Boolean);
      this.verifyGoogle = opt.verifyGoogle || null; this.googleId = opt.googleId || '';
      this.blocked = (opt.blockedWords || []).map(w => w.toLowerCase()).filter(Boolean);
      this.s = Object.assign({ start: this.now(), seq: 1, residents: {}, proposals: [], built: [], history: [], plans: [], chat: {}, dm: {}, notice: '', notices: [], news: [], products: [], vouchers: [], claims: [], reports: [], letters: [], designs: [], sets: [], matches: [], race: {}, leaders: {}, official: [], live: '', weather: 'cerah', night: { on: true, title: 'Pasar Malam', when: '', stalls: [] }, audit: [] }, state || {});
      this.on = new Map(); this.byToken = new Map(); this.dirty = false;
      for (const r of Object.values(this.s.residents)) this.byToken.set(r.token, r);
      for (const f of START) f.call(this);
    }
    // ----- alat bantu -----
    day() { return Math.floor((this.now() - this.s.start) / DAY) + 1; }
    wib() { return Math.floor((this.now() + 7 * 36e5) / DAY); } // hari berganti jam 00.00 WIB
    used() { return this.s.built.map(b => b.lot); }
    res(id) { return own(this.s.residents, String(id)) ? this.s.residents[id] : null; }
    pid(id) { for (const [c, p] of this.on) if (p.r.id === id) return [c, p]; return null; }
    send(c, m) { try { c.send(m); } catch { /* koneksi sudah putus */ } }
    all(m, f) { for (const [c, p] of this.on) if (!f || f(p, c)) this.send(c, m); }
    to(id, m) { const o = this.pid(id); if (o) this.send(o[0], m); }
    err(c, text) { this.send(c, { t: 'err', text }); }
    ok(c, text, done) { this.send(c, { t: 'ok', text, done }); }
    badWord(t) { const s = t.toLowerCase(); return this.blocked.some(w => s.includes(w)); }
    gate(p, k, ms) { const n = this.now(); if (n - (p.last[k] || -1e12) < ms) return false; p.last[k] = n; return true; }
    at(c, p, id) { const b = Peta.place(id); if (p.room === 'desa' && (Peta.dist(b, p.x, p.y) <= 3 || Math.hypot(b.at[0] - p.x, b.at[1] - p.y) <= 3)) return true; this.err(c, 'Jalan dulu ke ' + b.name + '.'); return false; }
    ktp(c, p) { if (!p.r.guest) return true; this.err(c, 'Bikin KTP dulu untuk memakai fitur ini.'); this.send(c, { t: 'needktp' }); return false; }
    admin(p) { return p.r.role === 'admin'; }
    log(text) { this.s.history.push({ day: this.day(), text }); if (this.s.history.length > 300) this.s.history.shift(); }
    // ----- koin -----
    ledger(r, n, why) { r.coins += n; r.ledger.push([this.now(), n, why]); if (r.ledger.length > 200) r.ledger.shift(); this.dirty = true; }
    earn(p, n, why) { // penghasilan kena batas harian
      const r = p.r, d = this.wib(); if (r.cap[0] !== d) r.cap = [d, 0];
      n = Math.max(0, Math.min(Math.round(n), D.CAP - r.cap[1])); if (!n) return 0;
      r.cap[1] += n; r.earned += n; this.ledger(r, n, why); return n;
    }
    pay(c, p, n, why) { if (p.r.coins < n) { this.err(c, `Koin kurang. Kamu butuh ${n} koin.`); return false; } this.ledger(p.r, -n, why); return true; }
    price(item) { let h = this.wib() * 7919; for (const k of item) h = (h * 31 + k.charCodeAt(0)) >>> 0; return Math.max(1, Math.round(D.ITEMS[item][1] * (0.8 + (h % 51) / 100))); }
    // ----- kebutuhan, tugas, prestasi -----
    needs(r) { // turun perlahan: penuh ke kosong sekitar 2 hari
      const n = this.now(), dt = (n - r.needsAt) / (48 * 36e5) * 100; r.needsAt = n; r.needs = r.needs.map(v => Math.max(0, v - Math.max(0, dt))); return r.needs;
    }
    feel(r, eff) { this.needs(r); for (const k in eff) if (own(Peta.N, k)) r.needs[Peta.N[k]] = Math.min(100, r.needs[Peta.N[k]] + eff[k]); this.dirty = true; }
    count(c, p, k, n = 1) {
      const r = p.r, d = this.wib(); if (r.tasks.d !== d) r.tasks = { d, n: {}, got: [] }; r.tasks.n[k] = (r.tasks.n[k] || 0) + n; r.stats[k] = (r.stats[k] || 0) + n; this.dirty = true;
      for (const [id, a] of Object.entries(D.ACH)) if (a[2] === k && r.stats[k] >= a[3] && !r.ach.includes(id)) { r.ach.push(id); this.ok(c, 'Prestasi baru: ' + a[0]); }
    }
    // ----- data yang dikirim -----
    pub(p) { const r = p.r; return { id: r.id, name: r.name, look: r.look, x: +p.x.toFixed(2), y: +p.y.toFixed(2), room: p.room, doing: p.doing, pet: r.pet && r.pets[r.pet] ? [r.pet, r.pets[r.pet]] : null, ride: p.ride, food: p.food, guest: r.guest, role: r.role }; }
    seen(p, m, not) { this.all(m, (q, c) => q.room === p.room && c !== not); }
    repub(p) { this.seen(p, { t: 'look', p: this.pub(p) }); }
    me(p) {
      const r = p.r, n = this.now(), d = this.wib(); if (r.tasks.d !== d) r.tasks = { d, n: {}, got: [] };
      return { t: 'me', id: r.id, name: r.name, guest: r.guest, google: !!r.google, email: r.email || '', role: r.role, look: r.look, status: r.status, job: r.job, gender: r.gender, rt: r.rt, no: r.no, code: r.code, joined: r.joined, photo: r.photo, coins: r.coins, earned: r.earned, ledger: r.ledger.slice(-60), cap: r.cap[0] === d ? r.cap[1] : 0, work: r.work, bag: r.bag, food: r.foods, seeds: r.seeds, tools: r.tools, ups: r.ups, dex: r.dex, wear: r.wear, fav: r.fav, sets: r.sets, slots: r.slots, needs: this.needs(r).map(Math.round), pets: r.pets, pet: r.pet, tasks: r.tasks, ach: r.ach, stats: r.stats, friends: r.friends.map(i => this.card(i)).filter(Boolean), asks: r.asks.map(i => this.card(i)).filter(Boolean), family: r.family.map(i => this.card(i)).filter(Boolean), famAsks: r.famAsks.map(i => this.card(i)).filter(Boolean), hide: r.hide, home: r.home, vouchers: this.s.claims.filter(k => k.id === r.id), stall: this.s.night.stalls.find(k => k.id === r.id) || null,
        crops: r.crops.map(k => k && { kind: k.kind, left: Math.max(0, k.at - n), ms: k.ms }), ride: p.ride && { ...p.ride, left: Math.max(0, r.rideTo - n) } };
    }
    push(c, p) { this.dirty = true; this.send(c, this.me(p)); }
    card(id) { const r = this.res(id); return r && { id: r.id, name: r.name, rt: r.rt, on: !r.hide && !!this.pid(r.id) }; }
    props(r) { return this.s.proposals.map(p => ({ id: p.id, text: p.text, kind: p.kind, by: p.by, votes: p.votes.length, mine: p.votes.includes(r.id) })).sort((a, b) => b.votes - a.votes || b.id - a.id); }
    village() { const s = this.s; return { built: s.built, history: s.history.slice(-60), plans: s.plans, notice: s.notice, notices: s.notices.slice(-20), news: s.news.slice(-30), products: s.products, vouchers: s.vouchers, designs: s.designs.slice(-60), quizsets: s.sets.map(q => ({ id: q.id, title: q.title, by: q.by, n: q.q.length })), leaders: Object.fromEntries(Object.entries(s.leaders).map(([k, id]) => [k, this.card(id)])), official: s.official, live: s.live, weather: s.weather, night: { ...s.night, stalls: s.night.stalls.filter(k => k.ok) } }; }
    sync(...w) { this.dirty = true; if (w.includes('village')) this.all({ t: 'village', v: this.village() }); if (w.includes('proposals')) for (const [c, p] of this.on) this.send(c, { t: 'proposals', list: this.props(p.r) }); }

    // ----- masuk dan keluar -----
    look(l, r) {
      l = l && typeof l === 'object' ? l : {}; const col = (v, d) => (HEX.test(v) ? v : d), out = { skin: col(l.skin, '#c68642'), shirt: col(l.shirt, '#e5176e'), pants: col(l.pants, '#33406b'), hair: col(l.hair, '#2b1d1a') };
      for (const [slot, def] of Object.entries(D.SLOTS)) { const k = l[slot]; out[slot] = own(D.WEAR, k) && D.WEAR[k][0] === slot && (!D.WEAR[k][2] || (r && r.wear.includes(k))) ? k : def; }
      const dz = l.design && this.s.designs.find(z => z.id === l.design); if (dz && r && (dz.byId === r.id || r.wear.includes('d' + dz.id))) out.design = { id: dz.id, a: dz.a, b: dz.b, p: dz.p };
      return out;
    }
    taken(name, but) { const n = name.toLowerCase(); return Object.values(this.s.residents).some(q => q !== but && !q.guest && q.name.toLowerCase() === n); }
    resident(o) {
      const id = this.s.seq++, r = { id, token: this.newId(), code: this.newId().replace(/[^a-z0-9]/gi, '').slice(0, 12).toUpperCase(), name: 'Tamu ' + id, guest: true, role: 'warga', google: '', email: '', status: '', job: '', gender: '', rt: -1, no: 0, joined: this.day(), photo: 0, look: null, coins: 20, earned: 0, given: 0, cap: [0, 0], ledger: [], work: '', bag: {}, foods: {}, seeds: {}, tools: [], ups: { petak: 0, tumbuh: 0, langka: 0 }, dex: {}, wear: [], fav: [], sets: [], slots: ['e_lambai', 'e_permisi', 'e_tepuk', 'e_kaget'], needs: [70, 70, 70, 70, 70, 70], needsAt: this.now(), visits: {}, friends: [], asks: [], family: [], famAsks: [], liked: [], likes: 0, pets: {}, pet: '', rideKind: '', rideTo: 0, tasks: { d: 0, n: {}, got: [] }, stats: {}, ach: [], hide: false, home: { wall: '#ffe9c9', floor: '#b97d4b', items: [] }, setsDone: [], mute: 0, ban: 0, pos: null, crops: Array(6).fill(null), ...o };
      r.look = this.look(r.look); this.s.residents[id] = r; this.byToken.set(r.token, r); this.dirty = true; return r;
    }
    join(c, r) {
      if (r.ban > this.now()) { this.send(c, { t: 'banned', text: 'Akun ini sedang diblokir pengurus desa.' }); return; }
      for (const [oc, op] of this.on) if (op.r === r) { this.leave(oc); this.send(oc, { t: 'kicked' }); if (oc.close) oc.close(); }
      const a = this.rand() * 6.28, ok = r.pos && Peta.walkable(r.pos[0], r.pos[1], this.used());
      const p = { r, x: ok ? r.pos[0] : Peta.SPAWN[0] + Math.cos(a), y: ok ? r.pos[1] : Peta.SPAWN[1] + Math.sin(a) * 0.5, room: 'desa', moved: this.now(), budget: 2, last: {}, doing: '', fish: null, quiz: null, game: null, ride: null, food: '', race: null, dirty: false, seenAt: this.now() };
      if (r.rideTo > this.now()) p.ride = { kind: r.rideKind, lead: r.id };
      this.on.set(c, p);
      this.send(c, { t: 'welcome', token: r.token, day: this.day(), start: this.s.start, google: this.googleId, votesNeeded: this.votesNeeded, buildCost: this.buildCost, residents: Object.values(this.s.residents).filter(q => !q.guest).length, players: [...this.on.values()].filter(q => q.room === p.room).map(q => this.pub(q)), online: this.on.size, proposals: this.props(r), village: this.village(), chat: this.chats(r) });
      this.push(c, p); this.seen(p, { t: 'join', p: this.pub(p) }, c); this.all({ t: 'online', n: this.on.size });
    }
    leave(c) {
      const p = this.on.get(c); if (!p) return; for (const f of LEAVE) f.call(this, c, p);
      if (p.room === 'desa') p.r.pos = [+p.x.toFixed(2), +p.y.toFixed(2)]; this.on.delete(c); this.seen(p, { t: 'leave', id: p.r.id }); this.all({ t: 'online', n: this.on.size }); this.dirty = true;
      if (p.r.guest && !p.r.earned && !p.r.ledger.length) { this.byToken.delete(p.r.token); delete this.s.residents[p.r.id]; } // tamu kosong tidak disimpan
    }
    room(c, p, name, x, y) {
      this.seen(p, { t: 'leave', id: p.r.id }, c); p.room = name; p.x = x; p.y = y; p.budget = 2;
      this.send(c, { t: 'room', room: name, x, y, players: [...this.on.values()].filter(q => q.room === name).map(q => this.pub(q)) }); this.seen(p, { t: 'join', p: this.pub(p) }, c);
    }
    handle(c, m) { // mengembalikan janji bila aksinya asinkron
      if (!m || typeof m !== 'object') return; const p = this.on.get(c);
      if (!p) { if (m.t === 'hello') { const r = typeof m.token === 'string' ? this.byToken.get(m.token) : null; if (r) this.join(c, r); else this.join(c, this.resident({})); } return; }
      p.seenAt = this.now(); const f = own(ACT, m.t) ? ACT[m.t] : null; if (f) return f.call(this, c, p, m);
    }
    tick() {
      const n = this.now(), moves = {};
      for (const [c, p] of this.on) {
        if (p.dirty) { (moves[p.room] = moves[p.room] || []).push([p.r.id, +p.x.toFixed(2), +p.y.toFixed(2)]); p.dirty = false; }
        if (p.fish && !p.fish.bit && n >= p.fish.at) { p.fish.bit = true; this.send(c, { t: 'fish', s: 'bite' }); }
        if (p.fish && n > p.fish.at + 1800) { p.fish = null; this.send(c, { t: 'fish', s: 'lost', text: 'Ikannya lepas. Tarik lebih cepat.' }); }
        if (p.ride && p.ride.lead === p.r.id && p.r.rideTo <= n) { this.dismount(p); this.ok(c, 'Waktu sewa kendaraan habis.'); this.push(c, p); }
      }
      for (const room in moves) this.all({ t: 'moves', list: moves[room] }, p => p.room === room);
      for (const f of TICK) f.call(this, n);
    }
    dismount(p) { const lead = p.ride && p.ride.lead; if (!lead) return; for (const q of this.on.values()) if (q.ride && q.ride.lead === lead && (p.r.id === lead || q === p)) { q.ride = null; this.repub(q); } }
    laju(p) { return p.ride ? D.RIDES[p.ride.kind][2] : 6.2; }
  }

  Object.assign(ACT, {
    // ----- KTP dan akun -----
    ktp(c, p, m) {
      const r = p.r, name = clean(m.name, 18), first = r.guest; if (name.length < 2) return this.err(c, 'Nama minimal 2 huruf.');
      if (this.badWord(name) || /^tamu\b/i.test(name)) return this.err(c, 'Nama itu tidak bisa dipakai.'); if (this.taken(name, r)) return this.err(c, 'Nama itu sudah dipakai warga lain.');
      if (!this.gate(p, 'ktp', 1500)) return this.err(c, 'Tunggu sebentar.');
      r.name = name; r.job = clean(m.job, 24); r.gender = ['L', 'P'].includes(m.gender) ? m.gender : ''; r.status = this.badWord(clean(m.status, 60)) ? '' : clean(m.status, 60); r.photo = Math.max(0, Math.min(7, m.photo | 0)); if (m.look) r.look = this.look(m.look, r);
      if (first) { // RT sepi dipilih otomatis bila warga tidak memilih
        const n = Array(9).fill(0); for (const q of Object.values(this.s.residents)) if (q.rt >= 0) n[q.rt]++;
        r.rt = Number.isInteger(m.rt) && m.rt >= 0 && m.rt < 9 ? m.rt : n.indexOf(Math.min(...n)); r.no = Math.max(0, ...Object.values(this.s.residents).filter(q => q.rt === r.rt).map(q => q.no)) + 1; r.guest = false; r.joined = this.day();
        this.all({ t: 'residents', n: Object.values(this.s.residents).filter(q => !q.guest).length });
      }
      this.push(c, p); this.repub(p); this.ok(c, first ? 'KTP terbit. Selamat datang, ' + name + '!' : 'KTP diperbarui.', 'ktp');
    },
    link(c, p, m) { // tautkan KTP lama dengan kode pemulihan
      if (!this.gate(p, 'link', 3000)) return this.err(c, 'Tunggu sebentar.'); const code = clean(m.code, 20).toUpperCase(), r = code.length >= 10 && Object.values(this.s.residents).find(q => q.code === code && !q.guest); if (!r) return this.err(c, 'Kode KTP tidak ditemukan.');
      this.swap(c, p, r);
    },
    async google(c, p, m) {
      if (!this.verifyGoogle) return this.err(c, 'Login Google belum diaktifkan pengurus.'); if (!this.gate(p, 'google', 2000)) return;
      let g; try { g = await this.verifyGoogle(String(m.credential || '')); } catch { return this.err(c, 'Login Google gagal. Coba lagi.'); } if (this.on.get(c) !== p) return;
      const old = Object.values(this.s.residents).find(q => q.google === g.sub), role = this.admins.includes(String(g.email).toLowerCase()) ? 'admin' : null;
      if (old && old !== p.r) { if (role) old.role = role; return this.swap(c, p, old); }
      p.r.google = g.sub; p.r.email = g.email; if (role) p.r.role = role; this.push(c, p); this.ok(c, 'Akun Google tersambung.');
    },
    logout(c, p) { this.leave(c); this.send(c, { t: 'loggedout' }); },
    hide(c, p, m) { p.r.hide = !!m.on; this.push(c, p); },
    // ----- gerak -----
    move(c, p, m) {
      const x = Number(m.x), y = Number(m.y), n = this.now(); if (!Number.isFinite(x) || !Number.isFinite(y)) return; if (p.ride && p.ride.lead !== p.r.id) return;
      p.budget = Math.min(8, p.budget + ((n - p.moved) / 1000) * (this.laju(p) + 2)); p.moved = n; // jatah jarak, jadi tidak bisa teleport
      const d = Math.hypot(x - p.x, y - p.y), u = this.used(); if (d > p.budget || (!Peta.walkable(x, y, u, p.room) && Peta.walkable(p.x, p.y, u, p.room))) return this.send(c, { t: 'snap', x: p.x, y: p.y });
      p.budget -= d; p.x = x; p.y = y; p.dirty = true; if (p.fish && d > 0.3) { p.fish = null; this.send(c, { t: 'fish', s: 'lost', text: 'Kamu pergi, kailnya ditarik.' }); }
      if (p.ride) for (const [, q] of this.on) if (q !== p && q.ride && q.ride.lead === p.r.id) { q.x = x; q.y = y; q.dirty = true; }
      if (p.race) this.checkpoint(c, p); const b = p.room === 'desa' && Peta.near(x, y);
      if (b && n - (p.r.visits[b.id] || 0) > 10 * MIN) { p.r.visits[b.id] = n; this.feel(p.r, b.eff); this.count(c, p, 'kunjung'); this.push(c, p); }
    },
    respawn(c, p) { if (!this.gate(p, 'respawn', 3000)) return; if (p.room !== 'desa') return this.room(c, p, 'desa', ...Peta.place('malam').at); p.race = null; [p.x, p.y] = Peta.SPAWN; p.dirty = true; this.send(c, { t: 'snap', x: p.x, y: p.y }); },
    teleport(c, p, m) { const x = Number(m.x), y = Number(m.y); if (p.room !== 'desa' || !Number.isFinite(x) || !Number.isFinite(y) || !Peta.walkable(x, y, this.used())) return this.err(c, 'Titik itu tidak bisa dipakai.'); if (!this.gate(p, 'tele', 60e3)) return this.err(c, 'Pindah titik bisa dipakai sekali per menit.'); p.race = null; p.x = x; p.y = y; p.dirty = true; this.send(c, { t: 'snap', x, y }); },
    malam(c, p, m) { if (m.out) return p.room === 'malam' && this.room(c, p, 'desa', ...Peta.place('malam').at); if (!this.s.night.on) return this.err(c, 'Pasar Malam sedang tutup.'); if (this.at(c, p, 'malam')) { this.dismount(p); this.room(c, p, 'malam', ...Peta.NIGHT.spawn); } },
    emote(c, p, m) { if (own(D.WEAR, m.e) && D.WEAR[m.e][0] === 'emote' && (!D.WEAR[m.e][2] || p.r.wear.includes(m.e)) && this.gate(p, 'emote', 700)) this.seen(p, { t: 'emote', id: p.r.id, e: m.e }); },
    doing(c, p, m) { const g = own(D.GAMES, m.g) ? D.GAMES[m.g][0] : ''; if (p.doing !== g) { p.doing = g; this.repub(p); } },
    // ----- usulan dan gotong royong -----
    propose(c, p, m) {
      if (!this.ktp(c, p)) return; const text = clean(m.text, 120); if (text.length < 8) return this.err(c, 'Jelaskan usulanmu, minimal 8 huruf.'); if (!own(Peta.KINDS, m.kind)) return this.err(c, 'Pilih jenis bangunan.'); if (this.badWord(text)) return this.err(c, 'Usulan itu mengandung kata yang tidak diizinkan.');
      if (this.s.proposals.filter(q => q.byId === p.r.id).length >= 2) return this.err(c, 'Kamu sudah punya 2 usulan yang belum terpilih.'); if (this.s.proposals.length >= 60) return this.err(c, 'Papan usulan sedang penuh.');
      this.s.proposals.push({ id: this.s.seq++, text, kind: m.kind, by: p.r.name, byId: p.r.id, votes: [p.r.id] }); this.settle(); this.sync('proposals'); this.ok(c, 'Usulan dikirim ke papan desa.', 'propose');
    },
    vote(c, p, m) { if (!this.ktp(c, p)) return; const q = this.s.proposals.find(o => o.id === m.id); if (!q) return; const i = q.votes.indexOf(p.r.id); if (i >= 0) q.votes.splice(i, 1); else { q.votes.push(p.r.id); this.count(c, p, 'pilih'); } this.settle(); this.sync('proposals'); this.push(c, p); },
    donate(c, p, m) {
      const b = this.s.built.find(o => o.lot === m.lot); if (!b || b.done) return; const n = Math.min(Math.floor(Number(m.n)) || 0, p.r.coins, this.buildCost - b.fund); if (n < 1) return this.err(c, 'Koinmu belum cukup.');
      this.ledger(p.r, -n, 'Gotong royong ' + b.name); p.r.given += n; b.fund += n; this.count(c, p, 'sumbang', n); if (b.fund >= this.buildCost) { b.done = true; b.day = this.day(); this.log(b.name + ' selesai dibangun. Usulan ' + b.by + '.'); this.all({ t: 'ok', text: b.name + ' selesai dibangun!' }); } this.sync('village'); this.push(c, p);
    },
    // ----- kebun, pancing, jual, toko, pekerjaan -----
    plant(c, p, m) {
      if (!this.at(c, p, 'kebun')) return; const i = m.i | 0, r = p.r; if (i < 0 || i >= r.crops.length || r.crops[i] || !own(D.CROPS, m.kind)) return; const k = D.CROPS[m.kind];
      if (r.seeds[m.kind] > 0) r.seeds[m.kind]--; else if (!this.pay(c, p, k.cost, 'Bibit ' + k.name)) return; const ms = k.ms * (1 - 0.15 * r.ups.tumbuh); r.crops[i] = { kind: m.kind, at: this.now() + ms, ms }; this.push(c, p);
    },
    harvest(c, p, m) { if (!this.at(c, p, 'kebun')) return; const i = m.i | 0, k = p.r.crops[i]; if (!k || k.at > this.now()) return; p.r.crops[i] = null; this.give(p, k.kind); this.count(c, p, 'panen'); this.push(c, p); this.ok(c, D.CROPS[k.kind].name + ' masuk tas. Jual di Pasar Desa.'); },
    cast(c, p) { if (!this.at(c, p, 'dermaga') || p.fish) return; p.fish = { at: this.now() + 1800 + this.rand() * 4000, bit: false }; this.send(c, { t: 'fish', s: 'wait' }); },
    pull(c, p) {
      const f = p.fish; if (!f) return; p.fish = null; if (!f.bit) return this.send(c, { t: 'fish', s: 'lost', text: 'Terlalu cepat, ikannya kabur.' });
      const z = this.rand(), u = p.r.ups.langka * 0.03, k = z < 0.02 + u ? 'arwana' : z < 0.1 + u * 2 ? 'patin' : z < 0.25 + u * 2 ? 'gurame' : z < 0.35 + u * 2 ? 'sandal' : z < 0.65 + u ? 'nila' : 'lele';
      this.give(p, k); p.r.dex[k] = (p.r.dex[k] || 0) + 1; if (k !== 'sandal') this.count(c, p, 'ikan'); this.send(c, { t: 'fish', s: 'got', text: 'Dapat ' + D.ITEMS[k][0].toLowerCase() + '!' }); this.push(c, p);
    },
    prices(c) { this.send(c, { t: 'prices', list: Object.fromEntries(Object.keys(D.ITEMS).map(k => [k, this.price(k)])) }); },
    sell(c, p, m) {
      if (!this.at(c, p, 'pasar')) return; const r = p.r, keys = m.item === 'all' ? Object.keys(r.bag) : own(r.bag, m.item) ? [m.item] : []; let sum = 0;
      for (const k of keys) sum += this.price(k) * r.bag[k] * ((r.work === 'petani' && own(D.CROPS, k)) || (r.work === 'nelayan' && r.tools.includes('pancing') && D.FISH.includes(k)) ? 1.25 : 1);
      if (!sum) return this.err(c, 'Tasmu masih kosong.'); const n = this.earn(p, sum, 'Jual hasil di pasar'); if (!n) return this.err(c, 'Batas penghasilan hari ini sudah tercapai. Coba lagi besok.'); for (const k of keys) delete r.bag[k]; this.push(c, p); this.ok(c, 'Laku ' + n + ' koin.');
    },
    work(c, p, m) { if (!own(D.JOBS, m.job)) return; p.r.work = m.job; this.push(c, p); this.ok(c, 'Sekarang kamu bekerja sebagai ' + D.JOBS[m.job][0].toLowerCase() + '.'); },
    math(c, p) { if (p.r.work !== 'programmer') return; const a = 2 + Math.floor(this.rand() * 11), b = 2 + Math.floor(this.rand() * 11), o = ['+', '-', '×'][Math.floor(this.rand() * 3)]; p.math = { v: o === '+' ? a * 3 + b : o === '-' ? a * 4 - b : a * b, at: this.now() }; this.send(c, { t: 'math', q: `${o === '+' ? a * 3 : o === '-' ? a * 4 : a} ${o} ${b}` }); },
    solve(c, p, m) { const z = p.math; if (!z || this.now() - z.at < 700) return; p.math = null; const good = Number(m.v) === z.v && m.v !== ''; const n = good ? this.earn(p, 2, 'Upah programmer') : 0; this.send(c, { t: 'solved', good, v: z.v, n }); this.push(c, p); ACT.math.call(this, c, p); },
    shop(c, p, m) {
      const r = p.r; if (!this.at(c, p, 'koperasi')) return;
      if (own(D.CROPS, m.k)) { const n = Math.max(1, Math.min(20, m.n | 0)); if (this.pay(c, p, D.CROPS[m.k].cost * n, 'Bibit ' + D.CROPS[m.k].name)) r.seeds[m.k] = (r.seeds[m.k] || 0) + n; }
      else if (own(D.TOOLS, m.k)) { if (!r.tools.includes(m.k) && this.pay(c, p, D.TOOLS[m.k][1], D.TOOLS[m.k][0])) r.tools.push(m.k); }
      else if (own(D.UPS, m.k)) { if (r.ups[m.k] < D.UPS[m.k][2] && this.pay(c, p, D.upCost(r.ups[m.k]), D.UPS[m.k][0])) { r.ups[m.k]++; if (m.k === 'petak') r.crops.push(null, null); } } else return; this.push(c, p);
    },
    food(c, p, m) { if (!own(D.FOODS, m.k)) return; const f = D.FOODS[m.k]; if (this.at(c, p, f[4]) && this.pay(c, p, f[1], f[0])) { p.r.foods[m.k] = (p.r.foods[m.k] || 0) + 1; this.push(c, p); this.ok(c, f[0] + ' masuk tas.'); } },
    eat(c, p, m) { if (!own(p.r.foods, m.k)) return; const f = D.FOODS[m.k]; if (--p.r.foods[m.k] < 1) delete p.r.foods[m.k]; this.feel(p.r, { nutrisi: f[2], senang: f[3] }); this.count(c, p, 'makan'); p.food = f[0]; this.repub(p); p.food = ''; this.push(c, p); },
    transfer(c, p, m) {
      if (!this.ktp(c, p)) return; const o = this.res(m.id), n = Math.floor(Number(m.n)) || 0; if (!o || o === p.r || !p.r.friends.includes(o.id)) return this.err(c, 'Transfer hanya bisa ke teman.'); if (n < 1 || n > 500) return this.err(c, 'Jumlah transfer 1 sampai 500 koin.'); if (!this.gate(p, 'transfer', 2000)) return; if (!this.pay(c, p, n, 'Transfer ke ' + o.name)) return;
      this.ledger(o, n, 'Transfer dari ' + p.r.name); this.push(c, p); this.ok(c, `${n} koin terkirim ke ${o.name}.`); const q = this.pid(o.id); if (q) { this.push(...q); this.ok(q[0], `${p.r.name} mengirim ${n} koin.`); }
    },
    voucher(c, p, m) { if (!this.ktp(c, p) || !this.at(c, p, 'bank')) return; const v = this.s.vouchers.find(o => o.id === m.id); if (!v || v.stock < 1) return this.err(c, 'Voucher itu sudah habis.'); if (!this.pay(c, p, v.cost, 'Voucher ' + v.name)) return; v.stock--; this.s.claims.push({ id: p.r.id, name: v.name, code: this.newId().replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase(), at: this.now(), used: false }); this.sync('village'); this.push(c, p); this.ok(c, 'Voucher masuk ke Dompet.'); },
    task(c, p, m) { const t = D.TASKS.find(o => o[0] === m.id), z = p.r.tasks; if (!t || z.d !== this.wib() || z.got.includes(t[0]) || (z.n[t[0]] || 0) < t[2]) return; const n = this.earn(p, t[3], 'Tugas harian'); if (!n) return this.err(c, 'Batas penghasilan hari ini sudah tercapai.'); z.got.push(t[0]); this.push(c, p); this.ok(c, `Bonus tugas ${n} koin.`); },
    board(c) {
      const rs = Object.values(this.s.residents).filter(r => !r.guest), top = f => rs.map(r => ({ id: r.id, name: r.name, rt: r.rt, work: r.work, n: f(r) })).filter(r => r.n > 0).sort((a, b) => b.n - a.n).slice(0, 20), rt = Array(9).fill(0); for (const r of rs) if (r.rt >= 0) rt[r.rt] += r.earned;
      this.send(c, { t: 'board', kaya: top(r => r.coins), sumbang: top(r => r.given), suka: top(r => r.likes), raket: top(r => r.stats.menang || 0), rt, lari: Object.entries(this.s.race).map(([id, ms]) => ({ id: +id, name: (this.res(id) || {}).name || '?', ms })).sort((a, b) => a.ms - b.ms).slice(0, 200), matches: this.s.matches.slice(-20) });
    }
  });
  World.prototype.give = function (p, k, n = 1) { p.r.bag[k] = (p.r.bag[k] || 0) + n; this.dirty = true; };
  World.prototype.swap = function (c, p, r) { // pindah ke KTP lain; saldo tamu ikut digabung
    const g = p.r; if (g.guest && g !== r) { if (g.coins > 20) this.ledger(r, g.coins - 20, 'Gabungan saldo tamu'); for (const k in g.bag) r.bag[k] = (r.bag[k] || 0) + g.bag[k]; }
    this.leave(c); if (g.guest && g !== r) { this.byToken.delete(g.token); delete this.s.residents[g.id]; } this.join(c, r); this.ok(c, 'KTP ' + r.name + ' tersambung di perangkat ini.', 'ktp');
  };
  World.prototype.settle = function () { // usulan yang cukup suara langsung mendapat kavling
    for (const q of [...this.s.proposals].sort((a, b) => b.votes.length - a.votes.length)) {
      if (q.votes.length < this.votesNeeded) continue; const u = this.used(), lot = Peta.LOTS.find(l => !u.includes(l.i)); if (!lot) return; this.s.proposals = this.s.proposals.filter(o => o !== q);
      const name = Peta.KINDS[q.kind], same = this.s.built.filter(b => b.kind === q.kind).length, b = { lot: lot.i, kind: q.kind, name: same ? name + ' ' + (same + 1) : name, text: q.text, by: q.by, fund: 0, done: false, day: this.day() };
      this.s.built.push(b); this.log('Usulan ' + q.by + ' terpilih: ' + b.name + '. Gotong royong dimulai.'); this.all({ t: 'ok', text: b.name + ' terpilih! Ayo gotong royong.' }); this.sync('village');
    }
  };
  const api = { World, ACT, TICK, START, LEAVE, clean, own, link, MIN };
  if (node) { module.exports = api; require('./social.js'); require('./play.js'); } else root.Dunia = api;
})(globalThis);
