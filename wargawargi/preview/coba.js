// Versi coba: server berjalan di dalam browser, warga lain adalah tokoh contoh.
(() => {
  const KEY = 'kk-coba2', P = Peta; let state = null; try { state = JSON.parse(localStorage.getItem(KEY)); } catch { /* mulai baru */ }
  const hour = 36e5, first = !state;
  const w0 = Date.now(), BOTS = [['Mbak Sari', { shirt: '#8b3fd1', kepala: 't_kerudung', skin: '#d99e6a', celana: 'c_rok' }, 'kucing'], ['Pak Darto', { shirt: '#18a05a', kepala: 't_caping', skin: '#8d5a34' }, 'ayam'], ['Raka', { shirt: '#1f8fd6', kepala: 't_topi', skin: '#c68642', baju: 'b_jersey' }], ['Bu Ningsih', { shirt: '#ff6a2a', rambut: 'r_kuncir', skin: '#d99e6a', baju: 'b_kebaya' }], ['Pak Harun', { shirt: '#f4f4f8', kepala: 't_peci', skin: '#c68642', celana: 'c_sarung' }], ['Dewi', { shirt: '#ffb400', rambut: 'r_panjang', skin: '#f0c49a', baju: 'b_batik' }, 'kelinci']];
  if (first) {
    const v = n => Array.from({ length: n }, (_, i) => 1000 + i);
    state = { start: w0 - 6 * 24 * hour, seq: 50, notice: 'Gotong royong koperasi tinggal 30 koin lagi. Yuk ikut patungan.', notices: [{ at: w0 - hour, text: 'Gotong royong koperasi tinggal 30 koin lagi. Yuk ikut patungan.' }],
      proposals: [{ id: 11, text: 'Tempat ngopi sambil lihat sungai', kind: 'kafe', by: 'Mbak Sari', byId: 1001, votes: v(4) }, { id: 12, text: 'Biar motor warga tidak mogok lagi', kind: 'bengkel', by: 'Pak Darto', byId: 1002, votes: v(2) }, { id: 13, text: 'Tempat bikin konten bareng anak muda', kind: 'studio', by: 'Raka', byId: 1003, votes: v(1) }],
      built: [{ lot: 0, kind: 'taman', name: 'Taman', text: '', by: 'Bu Ningsih', fund: 100, done: true, day: 2 }, { lot: 1, kind: 'baca', name: 'Taman Baca', text: '', by: 'Raka', fund: 100, done: true, day: 4 }, { lot: 2, kind: 'koperasi', name: 'Koperasi', text: '', by: 'Pak Darto', fund: 70, done: false, day: 6 }],
      history: [{ day: 2, text: 'Taman selesai dibangun. Usulan Bu Ningsih.' }, { day: 4, text: 'Taman Baca selesai dibangun. Usulan Raka.' }, { day: 6, text: 'Usulan Pak Darto terpilih: Koperasi. Gotong royong dimulai.' }], plans: [{ id: 20, text: 'Contoh rencana: jembatan kedua dekat dermaga' }],
      news: [{ id: 21, at: w0 - 5 * hour, title: 'Contoh berita: Taman Baca dibuka', body: 'Taman Baca usulan Raka sudah berdiri di blok kavling warga.\nIni contoh isi berita. Pengurus desa bisa menulis yang asli.', ten: 'Sample story: the reading park is open', ben: 'The reading park proposed by Raka now stands on the residents plots.\nThis is sample text.' }], vouchers: [{ id: 22, name: 'Contoh voucher es teh', cost: 40, stock: 5 }], designs: [{ id: 23, name: 'Belang Sungai', a: '#1f8fd6', b: '#f4f4f8', p: 1, by: 'Raka', byId: 1003, cost: 20 }],
      night: { on: true, title: 'Pasar Malam', when: 'setiap hari', stalls: [['Mbak Sari', 'Kerupuk Sari', 'Contoh lapak: aneka kerupuk'], ['Pak Darto', 'Sayur Darto', 'Contoh lapak: sayur segar'], ['Dewi', 'Batik Dewi', 'Contoh lapak: kain batik']].map(([by, name, what], i) => ({ id: [1001, 1002, 1006][i], by, name, what, url: '', color: ['#e5176e', '#18a05a', '#8b3fd1'][i], ok: true, slot: [84, 86, 95][i] })) } };
  }
  const w = new Dunia.World(state, { adminKey: 'coba' });
  const TALK = ['Pagi semua!', 'Koperasi tinggal sedikit lagi, yuk patungan', 'Cabai lagi mahal nggak di pasar?', 'Barusan dapat gurame!', 'Siapa mau ke dermaga?', 'Usulanku jangan lupa dipilih ya', 'Kopi dulu biar semangat', 'Kuis di sekolah lumayan susah'];
  const bots = BOTS.map(([name, look, pet], i) => { const c = { send(m) { if (m.t === 'ok' && / ingin berteman/.test(m.text)) setTimeout(() => { for (const id of [...w.res(1001 + i).asks]) w.handle(c, { t: 'friend', id }); }, 1500); } }, id = 1001 + i; const r = w.res(id) || w.resident({ id, token: 'contoh' + id, name, look, guest: false, rt: i % 3, no: 1 + Math.floor(i / 3), coins: 50, earned: 180 - i * 23, given: 70 - i * 9, pets: pet ? { [pet]: { name: 'Si ' + pet, gear: '', own: [], love: 0 } } : {}, pet: pet || '' }); w.join(c, r); return { c, p: w.on.get(c), path: null, wait: i * 900 }; });
  w.s.seq = Math.max(w.s.seq, 1100);
  let last = Date.now();
  setInterval(() => {
    const now = Date.now(), dt = Math.min(0.3, (now - last) / 1000); last = now;
    for (const b of bots) {
      if (b.wait > 0) { b.wait -= dt * 1000; continue; }
      if (!b.path) { const to = P.PLACES[Math.floor(Math.random() * P.PLACES.length)].at; b.path = P.path([b.p.x, b.p.y], [to[0] + Math.random() * 1.4 - 0.7, to[1]], w.used()) || null; if (!b.path) b.wait = 500; continue; }
      const t = b.path[0]; if (!t) { b.path = null; b.wait = 2500 + Math.random() * 7000; continue; }
      const dx = t[0] - b.p.x, dy = t[1] - b.p.y, l = Math.hypot(dx, dy), s = 2.8 * dt; if (l <= s) { b.p.x = t[0]; b.p.y = t[1]; b.path.shift(); } else { b.p.x += dx / l * s; b.p.y += dy / l * s; } b.p.dirty = true;
    }
    w.tick();
  }, 50);
  let n = 0; setInterval(() => { const b = bots[n % bots.length]; w.handle(b.c, { t: 'chat', room: 'kampung', text: TALK[n++ % TALK.length] }); }, 11000);
  // warga contoh ikut memilih usulan dan patungan, pelan-pelan
  setInterval(() => { const b = bots[Math.floor(Math.random() * bots.length)], q = w.s.proposals.find(o => !o.votes.includes(b.p.r.id) && !(o.id < 50)); if (q) w.handle(b.c, { t: 'vote', id: q.id }); }, 9000);
  const save = () => { if (globalThis.__reset) return; try { localStorage.setItem(KEY, JSON.stringify(w.s)); } catch { /* tidak apa-apa */ } }; setInterval(() => { if (w.dirty) { w.dirty = false; save(); } }, 2000); addEventListener('pagehide', save);
  globalThis.SambunganCoba = on => { const c = { send: m => { const s = JSON.stringify(m); setTimeout(() => on.message(JSON.parse(s))); }, close() {} }; setTimeout(on.open); return { send: m => w.handle(c, JSON.parse(JSON.stringify(m))) }; };
  globalThis.__w = w;
  addEventListener('DOMContentLoaded', () => { const p = document.createElement('p'); p.textContent = 'Versi coba. Warga lain di sini adalah tokoh contoh.'; p.className = 'trial'; document.querySelector('.brand').after(p); });
})();
