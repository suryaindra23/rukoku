// Game: skor mini game, kuis, badminton langsung, dan lomba lari.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports, Peta = node ? require('./map.js') : root.Peta, D = node ? require('./data.js') : root.Data, { World, ACT, TICK, START, LEAVE, clean, own } = node ? require('./world.js') : root.Dunia;
  Object.assign(ACT, {
    // Mini game berjalan di layar pemain. Server memeriksa lokasi, lama main, dan batas skor sebelum memberi koin.
    gstart(c, p, m) { if (!own(D.GAMES, m.g) || !this.at(c, p, D.GAMES[m.g][1])) return; p.game = { g: m.g, at: this.now() }; p.doing = D.GAMES[m.g][0]; this.repub(p); this.send(c, { t: 'gstart', g: m.g }); },
    gend(c, p, m) {
      const z = p.game; if (!z) return; p.game = null; p.doing = ''; this.repub(p); const g = D.GAMES[z.g], sec = (this.now() - z.at) / 1000; let s = Math.floor(Number(m.score)) || 0; s = Math.max(0, Math.min(s, g[5], Math.floor(sec * g[3])));
      if (sec < g[2] && s < g[5]) s = 0; const n = s ? this.earn(p, s * g[4], g[0]) : 0; if (s) this.count(c, p, 'game'); if (z.g === 'ayam' && s >= 10) this.give(p, 'telur', Math.floor(s / 10)); this.feel(p.r, { senang: 3 }); this.push(c, p); this.send(c, { t: 'gend', g: z.g, s, n, full: s > 0 && !n });
    },
    // ----- kuis sekolah dan mode mengajar -----
    quiz(c, p, m) {
      if (!this.at(c, p, 'sd')) return;
      if (!p.quiz) {
        if (m.set) { const q = this.s.sets.find(o => o.id === m.set); if (!q) return; p.quiz = { set: q.id, q: q.q.map(o => [o.q, o.o]), n: 0, right: 0, pay: p.r.setsDone.includes(q.id) || q.byId === p.r.id ? 0 : 2 }; }
        else { const wait = (p.r.quizAt || 0) + 60e3 - this.now(); if (wait > 0) return this.err(c, 'Istirahat dulu. Kuis berikutnya ' + Math.ceil(wait / 1000) + ' detik lagi.'); const l = [...D.QUIZ]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } p.quiz = { q: l.slice(0, 5), n: 0, right: 0, pay: 4 }; p.r.quizAt = this.now(); }
      }
      const z = p.quiz, [q, o] = z.q[z.n]; if (!z.opts) z.opts = o.map((_, i) => [this.rand(), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]); this.send(c, { t: 'quiz', s: 'ask', n: z.n + 1, of: z.q.length, q, opts: z.opts.map(i => o[i]) });
    },
    answer(c, p, m) {
      const z = p.quiz; if (!z || !z.opts) return; const right = z.opts[m.i | 0] === 0; if (right) z.right++; this.send(c, { t: 'quiz', s: 'mark', good: z.opts.indexOf(0), pick: m.i | 0 }); z.opts = null; z.n++;
      if (z.n >= z.q.length) { p.quiz = null; const w = this.earn(p, z.right * z.pay, 'Kuis sekolah'); if (z.set && !p.r.setsDone.includes(z.set)) p.r.setsDone.push(z.set); this.feel(p.r, { wawasan: 10 }); this.count(c, p, 'game'); this.send(c, { t: 'quiz', s: 'end', right: z.right, of: z.q.length, won: w }); this.push(c, p); }
    },
    teach(c, p, m) {
      if (!this.ktp(c, p)) return; const title = clean(m.title, 40), q = (Array.isArray(m.q) ? m.q : []).slice(0, 10).map(o => o && ({ q: clean(o.q, 120), o: (Array.isArray(o.o) ? o.o : []).slice(0, 4).map(t => clean(t, 40)) })).filter(o => o && o.q && o.o.length === 4 && o.o.every(Boolean)); if (title.length < 3 || !q.length) return this.err(c, 'Isi judul dan minimal 1 soal lengkap dengan 4 pilihan.');
      if (this.badWord(title + JSON.stringify(q))) return this.err(c, 'Ada kata yang tidak diizinkan.'); if (this.s.sets.filter(o => o.byId === p.r.id).length >= 5) return this.err(c, 'Maksimal 5 kuis per guru.'); this.s.sets.push({ id: this.s.seq++, title, by: p.r.name, byId: p.r.id, q }); this.sync('village'); this.ok(c, 'Kuismu sudah bisa dimainkan warga.', 'teach');
    },
    delteach(c, p, m) { this.s.sets = this.s.sets.filter(o => !(o.id === m.id && o.byId === p.r.id)); this.sync('village'); },
    // ----- lomba lari -----
    race(c, p, m) { if (m.stop) { p.race = null; return this.send(c, { t: 'race', s: 'stop' }); } if (!this.ktp(c, p) || !this.at(c, p, 'alun')) return; if (p.ride) return this.err(c, 'Lomba lari harus jalan kaki.'); p.race = { i: 0, at: this.now() }; p.doing = 'Lomba lari'; this.repub(p); this.send(c, { t: 'race', s: 'go', i: 0 }); },
    // ----- badminton -----
    gor(c, p) { this.send(c, { t: 'gor', list: this.lobby() }); },
    play(c, p, m) {
      if (!this.at(c, p, 'gor') || this.courtOf(p.r.id)) return; const size = m.size === 2 ? 2 : 1;
      if (m.coach) { const g = this.court(1, true); g.p.push(this.seat(p, 0, 0), { id: 0, name: 'Pelatih', side: 1, x: 10, vx: 0, sw: 0, bot: true, look: this.look({ shirt: '#ffb400', kepala: 't_topi' }) }); return this.kick(g); }
      if (!this.ktp(c, p) || !this.pay(c, p, 5, 'Tiket main badminton')) return; let g = this.courts.find(o => !o.on && o.size === size && !o.coach); if (!g) g = this.court(size, false); const n = g.p.length; g.p.push(this.seat(p, n % 2, n >> 1)); this.push(c, p); if (g.p.length === size * 2) this.kick(g); else { for (const q of g.p) this.to(q.id, { t: 'gorwait', n: g.p.length, of: size * 2 }); this.gorAll(); }
    },
    gorkey(c, p, m) { const g = this.courtOf(p.r.id); if (!g || !g.on) return; const q = g.p.find(o => o.id === p.r.id); q.vx = Math.max(-1, Math.min(1, Number(m.x) || 0)); if (['lob', 'drop', 'smash'].includes(m.hit)) { q.sw = this.now() + 260; q.shot = m.hit; } },
    gorquit(c, p) { this.quit(p); }, watch(c, p, m) { const g = this.courts.find(o => o.id === m.id); if (!g || !g.on || this.courtOf(p.r.id)) return this.err(c, 'Pertandingan itu sudah selesai.'); if (!g.w.includes(p.r.id)) { if (!this.pay(c, p, 5, 'Tiket nonton badminton')) return; this.courts.forEach(o => { o.w = o.w.filter(i => i !== p.r.id); }); g.w.push(p.r.id); this.push(c, p); this.gorAll(); } this.send(c, { t: 'gorstart', g: this.view(g), watch: true }); },
    cheer(c, p, m) { const g = this.courts.find(o => o.w.includes(p.r.id)); if (g && this.gate(p, 'cheer', 500) && ['👏', '🔥', '😱', '❤️'].includes(m.e)) this.gorSend(g, { t: 'cheer', e: m.e, name: p.r.name }); }
  });
  Object.assign(World.prototype, {
    checkpoint(c, p) {
      const z = p.race, t = Peta.RACE[z.i]; if (Math.hypot(t[0] - p.x, t[1] - p.y) > 2.2) return; z.i++; if (z.i < Peta.RACE.length) return this.send(c, { t: 'race', s: 'go', i: z.i });
      const ms = this.now() - z.at, best = this.s.race[p.r.id]; p.race = null; p.doing = ''; this.repub(p); if (!best || ms < best) this.s.race[p.r.id] = ms; const n = this.earn(p, 25, 'Lomba lari'); this.feel(p.r, { bugar: 20 }); this.count(c, p, 'lari'); this.push(c, p); this.send(c, { t: 'race', s: 'end', ms, best: this.s.race[p.r.id], n });
    },
    seat(p, side, back) { return { id: p.r.id, name: p.r.name, look: p.r.look, side, x: side ? 10 + back : 2 - back, vx: 0, sw: 0, shot: 'lob' }; },
    court(size, coach) { const g = { id: this.s.seq++, size, coach, on: false, p: [], w: [], sc: [0, 0], b: { x: 2, y: 2, vx: 0, vy: 0 }, serve: 0, wait: 0 }; this.courts.push(g); return g; },
    courtOf(id) { return this.courts.find(g => g.p.some(q => q.id === id)); },
    view(g) { return { id: g.id, size: g.size, coach: g.coach, p: g.p.map(q => ({ id: q.id, name: q.name, side: q.side, look: q.look, x: q.x })), sc: g.sc }; },
    lobby() { return this.courts.filter(g => !g.coach).map(g => ({ id: g.id, size: g.size, on: g.on, sc: g.sc, a: g.p.filter(q => !q.side).map(q => q.name), b: g.p.filter(q => q.side).map(q => q.name), w: g.w.length })); },
    gorAll() { this.all({ t: 'gor', list: this.lobby() }); }, gorSend(g, m) { for (const q of g.p) if (q.id) this.to(q.id, m); for (const i of g.w) this.to(i, m); },
    kick(g) { g.on = true; this.serve(g, 0); for (const q of g.p) { this.to(q.id, { t: 'gorstart', g: this.view(g) }); const o = this.pid(q.id); if (o) { o[1].doing = 'Badminton'; this.repub(o[1]); } } this.gorAll(); },
    serve(g, s) { g.serve = s; g.wait = this.now() + 1300; g.b = { x: s ? 9.5 : 2.5, y: 2.2, vx: 0, vy: 0, last: -1 }; for (const q of g.p) q.sw = 0; },
    quit(p) { const g = this.courtOf(p.r.id); if (!g) { for (const o of this.courts) if (o.w.includes(p.r.id)) { o.w = o.w.filter(i => i !== p.r.id); this.gorAll(); } return; } const q = g.p.find(o => o.id === p.r.id); if (!g.on) { g.p = g.p.filter(o => o !== q); g.p.forEach((o, i) => { o.side = i % 2; }); this.ledger(p.r, 5, 'Tiket badminton dikembalikan'); const o = this.pid(p.r.id); if (o) this.push(...o); if (!g.p.length) this.courts = this.courts.filter(o => o !== g); this.gorAll(); } else this.finish(g, 1 - q.side); },
    finish(g, win) {
      this.courts = this.courts.filter(o => o !== g); const names = s => g.p.filter(q => q.side === s).map(q => q.name).join(' & ');
      for (const q of g.p) { const o = this.pid(q.id); if (!o) continue; const [c, p] = o; p.doing = ''; this.repub(p); let n = 0; if (!g.coach && q.side === win) { n = this.earn(p, 15, 'Menang badminton'); this.count(c, p, 'menang'); } this.feel(p.r, { bugar: 10, senang: 5 }); this.count(c, p, 'game'); this.push(c, p); this.send(c, { t: 'gorend', win: q.side === win, sc: g.sc, n }); }
      for (const i of g.w) this.to(i, { t: 'gorend', watch: true, sc: g.sc, who: names(win) }); if (!g.coach) { this.s.matches.push({ at: this.now(), a: names(0), b: names(1), sc: g.sc, win }); if (this.s.matches.length > 100) this.s.matches.shift(); this.dirty = true; } this.gorAll();
    },
    point(g, s) { g.sc[s]++; this.gorSend(g, { t: 'gorpoint', sc: g.sc, s }); if (g.sc[s] >= 11 && (g.sc[s] - g.sc[1 - s] >= 2 || g.sc[s] >= 15)) this.finish(g, s); else { this.serve(g, s); if (!g.coach) this.gorAll(); } },
    hit(g, q) { // arahkan bola ke titik jatuh dengan waktu terbang tetap
      const b = g.b, d = q.side ? -1 : 1, r = this.rand, shot = q.shot === 'smash' && b.y < 1.9 ? 'lob' : q.shot; const T = { lob: 1.5, drop: 0.95, smash: 0.55 }[shot], to = 6 + d * (shot === 'drop' ? 1.2 + r() * 1.2 : shot === 'smash' ? 2.5 + r() * 2.5 : 3.6 + r() * 2.2);
      b.vx = (to - b.x) / T; b.vy = (4.9 * T * T - b.y) / T; b.last = q.side; b.t = 0; q.sw = 0; this.gorSend(g, { t: 'gorhit', id: q.id, shot });
    },
    stepCourt(g, dt, n) {
      for (const q of g.p) {
        if (q.bot) { const b = g.b, mine = b.last === 0 || (b.last < 0 && g.serve === 1), T = b.vy > 0 || b.y > 0 ? (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 19.6 * (b.y - 1.6)))) / 9.8 : 0, aim = mine ? Math.max(6.6, Math.min(11.6, b.x + b.vx * T)) : 9.4; q.vx = Math.max(-1, Math.min(1, (aim - q.x) * 2)) * 0.72; if (mine && n > g.wait && Math.abs(b.x - q.x) < 1.1 && b.y < 2.5 && b.x > 6 && this.rand() < 0.2) { q.sw = n + 200; q.shot = ['lob', 'lob', 'drop', 'smash'][Math.floor(this.rand() * 4)]; } }
        q.x = Math.max(q.side ? 6.5 : 0.2, Math.min(q.side ? 11.8 : 5.5, q.x + q.vx * 4.6 * dt));
      }
      const b = g.b; if (n < g.wait) return;
      if (b.last < 0) { const s = g.p.find(q => q.side === g.serve); b.x = s.x + (s.side ? -0.5 : 0.5); if (s.sw > n || n > g.wait + 6000) { s.shot = s.shot === 'smash' ? 'lob' : s.shot || 'lob'; this.hit(g, s); } return; }
      const px = b.x; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if ((px - 6) * (b.x - 6) <= 0 && px !== b.x && b.y < 1.5) return this.point(g, 1 - b.last);
      if (b.y <= 0) return this.point(g, b.x < 0 || b.x > 12 ? 1 - b.last : b.x < 6 ? 1 : 0);
      for (const q of g.p) if (q.sw > n && q.side !== b.last && (b.x < 6) === !q.side && Math.abs(b.x - q.x) < 1.35 && b.y < 3.1) { this.hit(g, q); break; }
    }
  });
  START.push(function () { this.courts = []; this.lastPlay = 0; });
  TICK.push(function (n) { const dt = Math.min(0.1, (n - (this.lastPlay || n)) / 1000); this.lastPlay = n; for (const g of [...this.courts]) { if (!g.on) continue; for (let i = 0; i < 2 && this.courts.includes(g); i++) this.stepCourt(g, dt / 2, n); if (this.courts.includes(g)) this.gorSend(g, { t: 'gors', b: [+g.b.x.toFixed(2), +g.b.y.toFixed(2)], p: g.p.map(q => +q.x.toFixed(2)) }); } });
  LEAVE.push(function (c, p) { this.quit(p); this.dismount(p); });
  if (node) module.exports = {};
})(globalThis);
