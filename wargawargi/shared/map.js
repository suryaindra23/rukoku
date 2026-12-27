// Peta desa. Dipakai bersama oleh server dan browser, supaya aturan jalan selalu sama.
(function (root) {
  const SIZE = 72, COLS = [12, 13, 30, 31, 48, 49], ROWS = [12, 13, 28, 29, 44, 45, 60, 61];
  const riverX = y => 54 + Math.round(Math.sin(y / 5));
  const N = { nutrisi: 0, senang: 1, bugar: 2, rukun: 3, istirahat: 4, wawasan: 5 };

  // [id, nama, x, y, lebar, dalam, keterangan, efek kebutuhan, terbuka?, titik berdiri?]
  const RAW = [
    ['balai', 'Balai Desa', 15, 15, 6, 5, 'Tempat warga mengusulkan dan memilih bangunan baru.', { rukun: 25, senang: 10, bugar: 15 }],
    ['ronda', 'Pos Ronda', 21, 23, 2, 2, 'Kopi, papan catur, dan kentongan.', { rukun: 20 }],
    ['karang', 'Karang Taruna', 15, 22, 4, 4, 'Markas anak muda desa.', { rukun: 20, senang: 10 }],
    ['rumah1', 'Rumah Pertama', 25, 22, 3, 3, 'Rumah yang berdiri paling awal di desa ini.', { rukun: 5 }],
    ['taman', 'Taman Desa', 23, 15, 6, 5, 'Bangku teduh, air mancur, dan jalur santai.', { senang: 15, bugar: 15, rukun: 10 }, 1],
    ['bola', 'Lapangan Bola', 33, 15, 9, 6, 'Rumputnya baru dipotong.', { senang: 25, bugar: 35 }, 1],
    ['gor', 'GOR Serbaguna', 43, 15, 5, 6, 'Badminton melawan warga lain, langsung dan bisa ditonton.', { bugar: 15 }],
    ['alun', 'Alun-alun', 33, 23, 8, 4, 'Titik kumpul warga dan garis start lomba lari.', { senang: 10, rukun: 10 }, 1],
    ['bioskop', 'Bioskop Desa', 43, 23, 5, 4, 'Layar siaran langsung desa.', { senang: 20 }],
    ['sd', 'Sekolah Desa', 15, 1, 6, 4, 'Kuis desa dan kelas buatan guru.', { wawasan: 25 }],
    ['smp', 'SMP Desa', 23, 1, 6, 4, 'Belajar bareng sebelum ujian.', { wawasan: 25 }],
    ['sma', 'SMA Desa', 15, 7, 6, 3, 'Banyak ekskulnya.', { wawasan: 25 }],
    ['kantin', 'Kantin Sekolah', 22, 7, 3, 3, 'Gorengannya selalu habis duluan.', { nutrisi: 25 }],
    ['pustaka', 'Perpustakaan', 26, 7, 3, 3, 'Sunyi dan banyak buku bagus.', { wawasan: 35 }],
    ['puskesmas', 'Puskesmas', 33, 1, 5, 4, 'Cocokkan keluhan pasien dengan penanganannya.', { bugar: 20 }],
    ['polisi', 'Kantor Polisi', 40, 1, 6, 4, 'Menjaga desa tetap aman.', { rukun: 15, wawasan: 10 }],
    ['damkar', 'Pemadam Kebakaran', 33, 7, 5, 4, 'Antar mobil pemadam lewat gang, lalu padamkan api.', { bugar: 25, rukun: 15 }],
    ['bank', 'Bank Desa', 40, 7, 3, 3, 'Cek mutasi dan tukar koin dengan voucher.', {}],
    ['warta', 'Kantor Warta', 44, 7, 4, 4, 'Berita desa dalam dua bahasa.', { wawasan: 10 }],
    ['suaka', 'Suaka Satwa', 1, 1, 10, 10, 'Rusa, burung, dan kolam teratai.', { senang: 20, wawasan: 15 }, 1],
    ['rahayu', 'Komplek Ibadah', 2, 16, 8, 6, 'Rumah ibadah berdampingan, hasil pilihan warga.', { rukun: 20, istirahat: 15 }],
    ['hutan', 'Hutan Desa', 1, 23, 10, 4, 'Jalur jelajah di bawah pohon tinggi.', { senang: 20, bugar: 10 }, 1],
    ['pasar', 'Pasar Desa', 15, 31, 7, 5, 'Jual panen dan ikan, lihat produk mitra.', { nutrisi: 20 }],
    ['minimarket', 'Minimarket Desa', 24, 31, 5, 4, 'Susun palet barang dan jaga kasir.', {}],
    ['koperasi', 'Koperasi Desa', 15, 38, 4, 4, 'Toko bibit, alat, dan upgrade kerja.', { nutrisi: 20, rukun: 10 }],
    ['gudang', 'Gudang Komoditas', 20, 38, 5, 4, 'Stok hasil panen desa.', {}],
    ['resto', 'Dapur Resto', 26, 38, 3, 4, 'Pesan makanan atau masak pesanan pelanggan.', { nutrisi: 10 }],
    ['kafe', 'Kafe Tepi Jalan', 33, 31, 4, 4, 'Pesan minuman atau jadi barista.', { rukun: 10 }],
    ['butik', 'Butik Warga', 38, 31, 4, 4, 'Coba busana di cermin dan buat desain sendiri.', {}],
    ['hewan', 'Toko Hewan', 43, 31, 4, 4, 'Adopsi teman jalan-jalan.', { senang: 10 }],
    ['lab', 'Lab Digital', 33, 37, 6, 5, 'Kuis logika dan tantangan koding.', { wawasan: 30 }],
    ['bengkel', 'Bengkel', 41, 37, 6, 5, 'Bongkar-pasang mesin dan sewa kendaraan.', { wawasan: 15, bugar: 10 }],
    ['malam', 'Pasar Malam', 33, 47, 14, 11, 'Ruang khusus berisi lapak warga.', { senang: 35, nutrisi: 10 }, 1, [40, 59.5]],
    ['plta', 'PLTA & PLTS Desa', 60, 2, 6, 5, 'Jaga turbin supaya listrik desa stabil.', { wawasan: 20 }],
    ['airterjun', 'Air Terjun', 58, 0, 2, 3, 'Segar, dan bagus buat foto.', { senang: 25, bugar: 5 }, 1, [58.8, 4]],
    ['ternak', 'Peternakan Ayam', 60, 15, 9, 6, 'Beri makan ayam dan kumpulkan telur.', { bugar: 5 }, 1],
    ['pilah', 'Gedung Pilah Sampah', 60, 23, 6, 4, 'Pilah sampah sesuai jenisnya.', { rukun: 5 }],
    ['kebun', 'Kebun Desa', 60, 31, 10, 6, 'Tanam, usir hama, dan atur irigasi.', { senang: 10, bugar: 15 }, 1],
    ['warung', 'Warung Desa', 59, 39, 4, 3, 'Layani pembeli yang antre.', { nutrisi: 30, rukun: 5 }],
    ['dermaga', 'Dermaga Sungai', 55, 43, 4, 1, 'Memancing ikan sungai.', { senang: 10 }, 1, [57.5, 43.5]],
    ['banksampah', 'Bank Sampah', 65, 39, 4, 4, 'Botol bekas pun ada nilainya.', { rukun: 15, bugar: 10 }],
    ['pabrik', 'Pabrik & IPAL', 60, 47, 7, 5, 'Limbahnya diolah dulu sebelum kembali ke sungai.', {}],
    ['tps', 'TPS', 68, 48, 3, 3, 'Tempat pembuangan sementara.', {}],
    ['sewa1', 'Gedung Disewakan', 60, 55, 5, 4, 'Kosong dan siap ditempati. Usaha apa yang cocok?', {}],
    ['sewa2', 'Gedung Disewakan', 66, 55, 5, 4, 'Kosong dan siap ditempati. Usaha apa yang cocok?', {}],
    ['gapura', 'Gapura Desa', 48, 63, 2, 1, 'Selamat datang di desa.', { rukun: 5 }, 1, [49, 65]]
  ];
  const PLACES = RAW.map(([id, name, x, y, w, d, note, eff, open, at]) => ({ id, name, x, y, w, d, note, eff, open: !!open, at: at || (open ? [x + w / 2, y + d / 2] : [x + w / 2, y + d + 0.5]) }));
  const place = id => PLACES.find(p => p.id === id);

  // 9 RT dalam 3 RW. Tiap blok punya beberapa rumah contoh; nomor rumah warga ada di daftar blok.
  const RTS = [[1, 31, 10, 5], [1, 38, 10, 5], [1, 46, 10, 6], [1, 53, 10, 6], [1, 63, 10, 8], [15, 63, 7, 8], [23, 63, 6, 8], [33, 63, 7, 8], [41, 63, 6, 8]]
    .map(([x, y, w, d], i) => ({ i, rt: (i % 3) + 1, rw: Math.floor(i / 3) + 1, name: `RT 0${(i % 3) + 1} / RW 0${Math.floor(i / 3) + 1}`, x, y, w, d, at: [x + w / 2, y + d + (y === 63 ? 0.4 : 0.6)] }));
  const HOUSES = [];
  for (const b of RTS) for (let y = b.y; y + 2 <= b.y + b.d; y += 3) for (let x = b.x; x + 2 <= b.x + b.w; x += 3) HOUSES.push({ id: 'rumah' + HOUSES.length, x, y, w: 2, d: 2, seed: HOUSES.length, rt: b.i });
  // Kavling untuk bangunan hasil usulan warga
  const LOTS = []; for (const y of [47, 51, 55]) for (const x of [15, 19, 23, 27]) LOTS.push({ i: LOTS.length, x, y, w: 3, d: 3 });
  const KINDS = { kafe: 'Kafe', bengkel: 'Bengkel', taman: 'Taman', klinik: 'Klinik', baca: 'Taman Baca', studio: 'Studio Kreatif', koperasi: 'Koperasi', lapangan: 'Lapangan Badminton' };
  const SPAWN = [31, 28.8];
  // Rute lomba lari: harus dilewati berurutan
  const RACE = [[37, 28.9], [48.9, 28.9], [48.9, 44.9], [31, 44.9], [13, 44.9], [13, 28.9], [13, 13], [31, 13], [31, 28.9]];

  function tile(x, y) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return 'void';
    const road = COLS.includes(x) || ROWS.includes(y), wet = Math.abs(x - riverX(y)) <= 2;
    if (y === 43 && x >= 55 && x <= 58) return 'dock';
    if (wet) return road ? 'bridge' : 'water';
    if (road) return 'road';
    if ((y === 14 || y === 27) && x > 13 && x < 48) return 'plaza';
    const k = place('kebun'); if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.d) return 'farm';
    return 'grass';
  }
  const inside = (b, x, y) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.d;
  const solidAt = new Map(); // indeks petak supaya cek tabrakan cepat
  for (const b of [...PLACES.filter(p => !p.open), ...HOUSES]) for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) solidAt.set(y * SIZE + x, b);

  // Ruang pasar malam: 100 lapak, 10 baris x 10 kolom
  const NIGHT = { size: 34, spawn: [17, 32.5], stall: i => ({ i, x: 2 + (i % 10) * 3 + (i % 10 > 4 ? 1 : 0), y: 2 + Math.floor(i / 10) * 3, w: 2, d: 1 }) };
  const nightSolid = new Set(); for (let i = 0; i < 100; i++) { const s = NIGHT.stall(i); nightSolid.add(s.y * 34 + s.x); nightSolid.add(s.y * 34 + s.x + 1); }

  function walkable(x, y, usedLots, room) {
    if (room === 'malam') return x > 0.3 && y > 0.3 && x < 33.7 && y < 33.7 && !nightSolid.has(Math.floor(y) * 34 + Math.floor(x));
    if (!(x > 0.2 && y > 0.2 && x < SIZE - 0.2 && y < SIZE - 0.2)) return false;
    const fx = Math.floor(x), fy = Math.floor(y);
    if (tile(fx, fy) === 'water' || solidAt.has(fy * SIZE + fx)) return false;
    if (usedLots) for (const i of usedLots) if (inside(LOTS[i], x, y)) return false;
    return true;
  }
  const dist = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.d));
  const near = (x, y, max = 1.6) => { let best = null, bd = max; for (const p of PLACES) { const d = Math.min(dist(p, x, y), Math.hypot(p.at[0] - x, p.at[1] - y)); if (d < bd) { bd = d; best = p; } } return best; };
  const nearRT = (x, y) => RTS.find(b => dist(b, x, y) < 1.2) || null;
  // Jalur terpendek per petak (BFS 8 arah)
  function path(from, to, used, room) {
    const S = 100, k = (x, y) => y * S + x, ok = (x, y) => walkable(x + 0.5, y + 0.5, used, room);
    const s = [Math.floor(from[0]), Math.floor(from[1])], t = [Math.floor(to[0]), Math.floor(to[1])];
    if (!ok(t[0], t[1])) return null;
    const prev = new Map([[k(...s), null]]), q = [s];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      if (x === t[0] && y === t[1]) { const out = []; let c = q[i]; while (c) { out.push([c[0] + 0.5, c[1] + 0.5]); c = prev.get(k(...c)); } out.reverse(); out.shift(); out.push(to); return out; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (prev.has(k(nx, ny)) || !ok(nx, ny) || (dx && dy && (!ok(x + dx, y) || !ok(x, y + dy)))) continue;
        prev.set(k(nx, ny), q[i]); q.push([nx, ny]);
      }
    }
    return null;
  }
  const api = { SIZE, COLS, ROWS, PLACES, place, RTS, HOUSES, LOTS, KINDS, SPAWN, RACE, NIGHT, N, tile, walkable, near, nearRT, dist, path, riverX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Peta = api;
})(globalThis);
