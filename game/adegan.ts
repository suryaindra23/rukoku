import * as Phaser from 'phaser';
import { gambarBangunan, gambarBenda, gambarOrang, gambarPohon, gambarTanah, PEMAIN, ukuran, WARGA, type Orang, type Tampilan } from './gambar';
import { BANGUNAN, BENDA, bisa, iso, kedalaman, kedalamanBangunan, kePetak, L, pintu, POHON, PX, PY, RUMAH, rute, T, TEMPAT, type Bangunan, type IdTempat } from './peta';

const SS = 2; // Tekstur digambar dua kali lipat supaya tajam.
type Titik = { x: number; y: number };
type Tokoh = Titik & { s: Phaser.GameObjects.Image; kunci: string; jalur: Titik[]; jeda: number; jam: number };
export type Acara = { dekat(id: IdTempat | null): void; tiba(id: IdTempat): void; sampai(): void };
export type Kontrol = {
  tampilan(t: Tampilan): void; jalanKe(id: IdTempat): void; antar(rumah: number | null): void; naik(id: string): void;
  jeda(ya: boolean): void; warga(gerak: boolean): void; zoom(d: number): void; hancur(): void;
};

export async function mulaiKota(el: HTMLElement, awal: Tampilan, acara: Acara): Promise<Kontrol> {
  await document.fonts.load('700 20px "Passion One"').catch(() => {});
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const tekan = new Set<string>();
  let tampil = awal, wargaGerak = true, tidur = false, tujuan: Bangunan | null = null, masukKe: IdTempat | null = null, dekat: IdTempat | null = null;
  let pemain: Tokoh, penunjuk: Phaser.GameObjects.Triangle, penanda: Phaser.GameObjects.Triangle, adegan: Phaser.Scene, perbesar = 1;
  const orang: Tokoh[] = [];
  const gedung = new Map<string, { b: Bangunan; s: Phaser.GameObjects.Image; k: HTMLCanvasElement }>();
  const zoomDasar = () => Math.max(0.95, Math.min(1.5, el.clientWidth / 900)) * dpr;

  function tekstur(kunci: string, w: number, h: number, ox: number, oy: number, f: (c: CanvasRenderingContext2D) => void) {
    const t = adegan.textures.exists(kunci) ? (adegan.textures.get(kunci) as Phaser.Textures.CanvasTexture) : adegan.textures.createCanvas(kunci, w * SS, h * SS)!;
    const c = t.context; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w * SS, h * SS); c.setTransform(SS, 0, 0, SS, ox * SS, oy * SS); f(c); t.refresh();
    return t;
  }
  const taruh = (x: number, y: number, kunci: string, ox: number, oy: number) => adegan.add.image(x, y, kunci).setOrigin(ox, oy).setScale(1 / SS);

  function gambarUlang(b: Bangunan) {
    const u = ukuran(b), kunci = 'b-' + b.id;
    const t = tekstur(kunci, u.lebar, u.tinggi, u.ox, u.oy, (c) => gambarBangunan(c, b, tampil));
    if (gedung.has(b.id)) return;
    const p = iso(b.x, b.y);
    // Titik jangkar di sudut bawah supaya animasi naik tingkat tumbuh dari tanah.
    const kaki = (u.oy + (b.w + b.h) * PY) / u.tinggi;
    const s = taruh(p.x, p.y + (b.w + b.h) * PY, kunci, u.ox / u.lebar, kaki).setDepth(kedalamanBangunan(b));
    gedung.set(b.id, { b, s, k: t.getSourceImage() as HTMLCanvasElement });
  }

  function buatTokoh(kunci: string, o: Orang, x: number, y: number): Tokoh {
    for (const l of [0, 1, 3]) for (const pk of kunci === 'p' ? [0, 1] : [0]) tekstur(`${kunci}-${l}-${pk}`, 40, 56, 20, 50, (c) => gambarOrang(c, o, l, !!pk));
    return { x, y, s: taruh(0, 0, `${kunci}-0-0`, 0.5, 50 / 56), kunci, jalur: [], jeda: 0, jam: 0 };
  }
  function gerak(t: Tokoh, dx: number, dy: number, dt: number, paket: boolean) {
    const jalan = dx !== 0 || dy !== 0;
    t.jam = jalan ? t.jam + dt : 0;
    if (dx - dy) t.s.setFlipX(dx - dy < 0);
    t.s.setTexture(`${t.kunci}-${jalan ? [1, 0, 3, 0][Math.floor(t.jam * 8) % 4] : 0}-${paket ? 1 : 0}`);
    const p = iso(t.x, t.y); t.s.setPosition(p.x, p.y).setDepth(kedalaman(t.x, t.y));
  }
  /** Memajukan tokoh di jalurnya, mengembalikan arah geraknya. */
  function ikuti(t: Tokoh, laju: number) {
    const [n] = t.jalur; if (!n) return [0, 0];
    const dx = n.x - t.x, dy = n.y - t.y, d = Math.hypot(dx, dy);
    if (d <= laju) { t.x = n.x; t.y = n.y; t.jalur.shift(); return [dx, dy]; }
    t.x += (dx / d) * laju; t.y += (dy / d) * laju; return [dx, dy];
  }
  const kePintu = (b: Bangunan) => { pemain.jalur = rute(pemain, pintu(b)); };

  function klik(p: Phaser.Input.Pointer) {
    if (tidur || p.getDistance() > 14 * dpr) return;
    const w = adegan.cameras.main.getWorldPoint(p.x, p.y);
    masukKe = null;
    for (const g of [...gedung.values()].sort((a, b) => b.s.depth - a.s.depth)) {
      const u = ukuran(g.b), o = iso(g.b.x, g.b.y), px = (w.x - o.x + u.ox) * SS, py = (w.y - o.y + u.oy) * SS;
      if (px < 0 || py < 0 || px >= g.k.width || py >= g.k.height || g.k.getContext('2d')!.getImageData(px, py, 1, 1).data[3] < 40) continue;
      kePintu(g.b);
      if (g.b.jenis in TEMPAT) { masukKe = g.b.jenis as IdTempat; if (!pemain.jalur.length) { const id = masukKe; masukKe = null; acara.tiba(id); } }
      return;
    }
    const t = kePetak(w.x, w.y);
    if (bisa(t.x, t.y)) pemain.jalur = rute(pemain, t);
  }

  function buat(this: Phaser.Scene) {
    adegan = this;
    tekstur('tanah', (L + T) * PX, (L + T) * PY, T * PX, 0, gambarTanah);
    taruh(0, 0, 'tanah', T / (L + T), 0).setDepth(-1);
    BANGUNAN.forEach(gambarUlang);
    POHON.forEach(([x, y], i) => { const n = i % 3 ? 1 : 0; if (!this.textures.exists('pohon' + n)) tekstur('pohon' + n, 80, 100, 40, 84, (c) => gambarPohon(c, n)); const p = iso(x + 0.5, y + 0.5); taruh(p.x, p.y, 'pohon' + n, 0.5, 0.84).setDepth(kedalaman(x + 0.5, y + 0.5)); });
    BENDA.forEach((b) => { const k = 'benda-' + b.jenis; if (!this.textures.exists(k)) tekstur(k, 60, 100, 30, 84, (c) => gambarBenda(c, b.jenis)); const p = iso(b.x + 0.5, b.y + 0.5); taruh(p.x, p.y, k, 0.5, 0.84).setDepth(kedalaman(b.x + 0.5, b.y + 0.5)); });
    pemain = buatTokoh('p', PEMAIN, 7.5, 11.5);
    for (let i = 0; i < 9; i++) { const n = buatTokoh('w' + (i % WARGA.length), WARGA[i % WARGA.length], 3.5 + i * 2.6, i % 2 ? 13.5 : 18.5); if (bisa(n.x, n.y)) orang.push(n); else n.s.destroy(); }
    orang.forEach((o) => gerak(o, 0, 0, 0, false));
    penanda = this.add.triangle(0, 0, 0, 0, 24, 0, 12, 18, 0xb42318).setStrokeStyle(2, 0xffffff).setDepth(99999).setVisible(false);
    penunjuk = this.add.triangle(0, 0, 0, 0, 16, 7, 0, 14, 0xb42318).setStrokeStyle(2, 0xffffff).setDepth(99999).setVisible(false);
    const cam = this.cameras.main; cam.setBackgroundColor('#93B878').setZoom(zoomDasar());
    gerak(pemain, 0, 0, 0, false); cam.startFollow(pemain.s, false, 0.12, 0.12, 0, 30); cam.centerOn(pemain.s.x, pemain.s.y - 30);
    this.input.on('pointerup', klik);
    this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, y: number) => zoom(y > 0 ? -0.1 : 0.1));
  }

  function perbarui(this: Phaser.Scene, _t: number, ms: number) {
    const dt = Math.min(ms, 50) / 1000, laju = (tekan.has('shift') ? 7.5 : 4.8) * dt;
    const ada = (...k: string[]) => (k.some((x) => tekan.has(x)) ? 1 : 0);
    const sx = ada('d', 'arrowright') - ada('a', 'arrowleft'), sy = ada('s', 'arrowdown') - ada('w', 'arrowup');
    let arah = [0, 0];
    if (sx || sy) {
      pemain.jalur = []; masukKe = null;
      const gx = sx + sy, gy = sy - sx, d = Math.hypot(gx, gy); arah = [gx / d, gy / d];
      const nx = pemain.x + arah[0] * laju, ny = pemain.y + arah[1] * laju;
      if (bisa(nx, pemain.y)) pemain.x = nx; if (bisa(pemain.x, ny)) pemain.y = ny;
    } else if (pemain.jalur.length) {
      arah = ikuti(pemain, laju);
      if (!pemain.jalur.length && masukKe) { const id = masukKe; masukKe = null; acara.tiba(id); }
    }
    gerak(pemain, arah[0], arah[1], dt, !!tujuan);

    if (wargaGerak) for (const o of orang) {
      if (o.jalur.length) { const [x, y] = ikuti(o, 1.6 * dt); gerak(o, x, y, dt, false); if (!o.jalur.length) o.jeda = 1 + Math.random() * 4; }
      else if ((o.jeda -= dt) <= 0) { const k = { x: Math.random() * L, y: [5, 6, 10, 13, 18, 21][Math.floor(Math.random() * 6)] + 0.5 }; if (bisa(k.x, k.y)) o.jalur = rute(o, k); }
      else gerak(o, 0, 0, dt, false);
    }

    // Bangunan yang menutupi pemain dibuat tembus pandang.
    for (const { b, s } of gedung.values()) {
      const p = iso(b.x, b.y), dx = pemain.s.x - p.x;
      const tinggi = b.jenis === 'rumah' ? 40 : b.jenis === 'toko' ? 30 + 32 * tampil.level.toko : 60;
      const tutup = pemain.y < b.y && dx > -b.h * PX && dx < b.w * PX && pemain.s.y > p.y + Math.abs(dx) / 2 - tinggi;
      s.setAlpha(s.alpha + ((tutup ? 0.4 : 1) - s.alpha) * 0.2);
    }
    const g = [...gedung.values()].find(({ b }) => b.jenis in TEMPAT && Math.hypot(pintu(b).x - pemain.x, pintu(b).y - pemain.y) < 1.5);
    const id = (g?.b.jenis as IdTempat) ?? null; if (id !== dekat) { dekat = id; acara.dekat(id); }

    if (tujuan) {
      const q = pintu(tujuan), p = iso(q.x, q.y), sudut = Math.atan2(p.y - pemain.s.y, p.x - pemain.s.x);
      penanda.setPosition(p.x, p.y - 74); penunjuk.setPosition(pemain.s.x + Math.cos(sudut) * 40, pemain.s.y - 18 + Math.sin(sudut) * 30).setRotation(sudut);
      if (Math.hypot(q.x - pemain.x, q.y - pemain.y) < 1.1) { pasang(null); acara.sampai(); }
    }
  }
  function pasang(b: Bangunan | null) { tujuan = b; penanda.setVisible(!!b); penunjuk.setVisible(!!b); }
  function zoom(d: number) { perbesar = Math.max(0.6, Math.min(1.8, perbesar + d)); adegan.cameras.main.setZoom(zoomDasar() * perbesar); }

  const isian = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  const turun = (e: KeyboardEvent) => { if (tidur || isian(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); tekan.add(k); if (k.startsWith('arrow')) e.preventDefault(); };
  const lepas = (e: KeyboardEvent) => tekan.delete(e.key.toLowerCase());
  const kosong = () => tekan.clear();
  window.addEventListener('keydown', turun); window.addEventListener('keyup', lepas); window.addEventListener('blur', kosong);

  const game = await new Promise<Phaser.Game>((ok) => {
    const g: Phaser.Game = new Phaser.Game({
      type: Phaser.AUTO, parent: el, banner: false, audio: { noAudio: true }, backgroundColor: '#93B878',
      scale: { mode: Phaser.Scale.NONE, width: el.clientWidth * dpr, height: el.clientHeight * dpr, zoom: 1 / dpr },
      input: { keyboard: false }, scene: { create() { buat.call(this as unknown as Phaser.Scene); ok(g); }, update: perbarui },
    });
  });
  const pantau = new ResizeObserver(() => { if (!el.clientWidth) return; game.scale.resize(el.clientWidth * dpr, el.clientHeight * dpr); zoom(0); });
  pantau.observe(el);

  return {
    tampilan(t) { tampil = t; BANGUNAN.filter((b) => ['toko', 'gudang', 'bank'].includes(b.id)).forEach(gambarUlang); },
    jalanKe(id) { const b = BANGUNAN.find((x) => x.id === id)!; masukKe = null; kePintu(b); },
    antar(n) { pasang(n === null ? null : RUMAH[n]); },
    naik(id) {
      const g = gedung.get(id); if (!g || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      adegan.tweens.add({ targets: g.s, scaleY: { from: 0.32, to: 1 / SS }, duration: 700, ease: 'Bounce.easeOut' });
    },
    jeda(ya) { tidur = ya; tekan.clear(); if (ya) game.loop.sleep(); else game.loop.wake(); },
    warga(ya) { wargaGerak = ya; },
    zoom,
    hancur() { pantau.disconnect(); window.removeEventListener('keydown', turun); window.removeEventListener('keyup', lepas); window.removeEventListener('blur', kosong); game.destroy(true); },
  };
}
