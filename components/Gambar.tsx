'use client';
import { useEffect, useRef } from 'react';
import { gambarBangunan, gambarKota, ukuran, type Tampilan } from '@/game/gambar';
import { BANGUNAN, iso } from '@/game/peta';

const TOKO = BANGUNAN.find((b) => b.id === 'toko')!;
const huruf = () => document.fonts.load('700 20px "Passion One"').catch(() => {});

/** Potongan kota yang sama dengan di game, digambar sekali tanpa mesin game. */
export function PotretKota({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const k = ref.current!;
    const t: Tampilan = { nama: 'Toko Anda', cat: 'kunyit', level: { toko: 5, gudang: 3, bank: 3 } };
    const gambar = () => {
      const { clientWidth: w, clientHeight: h } = k, d = Math.min(2, devicePixelRatio || 1);
      if (!w) return;
      k.width = w * d; k.height = h * d;
      const p = iso(8.4, 10.2, 48), s = Math.max(0.95, Math.min(1.75, w / 640));
      if (innerWidth >= 900) p.x -= (w * 0.17) / s; // Plakat menutup sisi kiri.
      gambarKota(k.getContext('2d')!, t, p.x, p.y, s * d, k.width, k.height);
    };
    const o = new ResizeObserver(gambar); o.observe(k); void huruf().then(gambar);
    return () => o.disconnect();
  }, []);
  return <canvas ref={ref} className="potret" role="img" aria-label={label} />;
}

export function GambarToko({ level }: { level: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const u = ukuran(TOKO), potong = [150, 135, 118, 62, 0][level - 1], tinggi = u.tinggi - potong;
  useEffect(() => {
    const k = ref.current!; k.width = u.lebar * 2; k.height = tinggi * 2;
    const gambar = () => { const c = k.getContext('2d')!; c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, u.lebar, tinggi); c.translate(u.ox, u.oy - potong); gambarBangunan(c, TOKO, { nama: 'Toko Anda', cat: 'putih', level: { toko: level, gudang: 1, bank: 1 } }); };
    void huruf().then(gambar);
  });
  return <canvas ref={ref} width={u.lebar * 2} height={tinggi * 2} style={{ width: u.lebar, aspectRatio: `${u.lebar} / ${tinggi}` }} aria-hidden="true" />;
}
