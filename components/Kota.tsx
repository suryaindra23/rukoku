'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Kontrol } from '@/game/adegan';
import { cocokHak, CEPAT, modulUntuk, type Peran } from '@/lib/modul';
import { RUMAH, TEMPAT, type IdTempat } from '@/game/peta';
import { BATAS_ANTAR_DETIK, CAT, HADIAH_ANTAR, tingkat, type KodeCat, type Tempat } from '@/lib/aturan';
import { NAMA } from '@/lib/brand';
import type { Kota as DataKota } from '@/lib/erp';
import Bank from './Bank';
import Gudang from './Gudang';
import { TombolKeluar } from './Kerangka';
import Ringkasan from './Ringkasan';
import Toko from './Toko';
import { Dialog, kirim } from './ui';
import './kota.css';

const TAMU: DataKota = {
  nama: 'Toko Contoh', koin: 0, cat: 'putih', cat_dimiliki: ['putih'], sisaAntar: 99, peran: 'pemilik',
  tingkat: { toko: tingkat(0), gudang: tingkat(0), bank: tingkat(0) }, tugas: { jual: false, kas: false, antar: false },
};
const URUT = Object.keys(TEMPAT) as IdTempat[];
const tampilan = (d: DataKota) => ({ nama: d.nama, cat: d.cat, level: { toko: d.tingkat.toko.level, gudang: d.tingkat.gudang.level, bank: d.tingkat.bank.level } });

export default function Kota({ awal }: { awal: DataKota | null }) {
  const tamu = !awal;
  const [data, setData] = useState(awal ?? TAMU);
  const wadah = useRef<HTMLDivElement>(null);
  const kontrol = useRef<Kontrol>(null);
  const [siap, setSiap] = useState<'muat' | 'ya' | 'gagal'>('muat');
  const [dekat, setDekat] = useState<IdTempat | null>(null);
  const [ruang, setRuang] = useState<IdTempat | null>(null);
  const [daftar, setDaftar] = useState(false);
  const [kabar, setKabar] = useState('');
  const [warga, setWarga] = useState(true);
  const [kiriman, setKiriman] = useState<{ id: string; rumah: number; akhir: number } | null>(null);
  const [sisa, setSisa] = useState(0);
  const lama = useRef(data);

  const segarkan = useCallback(async () => {
    if (tamu) return;
    try {
      const r = await fetch('/api/kota', { cache: 'no-store' });
      if (r.ok) setData(await r.json());
    } catch { /* Tampilan kota tetap memakai data terakhir. */ }
  }, [tamu]);

  const sampai = useRef(() => {});
  sampai.current = async () => {
    if (!kiriman) return;
    setKiriman(null);
    if (tamu) { setData((d) => ({ ...d, koin: d.koin + HADIAH_ANTAR, tugas: { ...d.tugas, antar: true } })); setKabar(`Paket sampai, dapat ${HADIAH_ANTAR} koin. Koin tamu hilang saat halaman ditutup.`); return; }
    try { await kirim('/api/kota/antar', { aksi: 'selesai', id: kiriman.id }); setKabar(`Paket sampai, dapat ${HADIAH_ANTAR} koin.`); await segarkan(); }
    catch (e) { setKabar((e as Error).message); }
  };

  useEffect(() => {
    let batal = false;
    import('@/game/adegan').then((m) => batal ? null : m.mulaiKota(wadah.current!, tampilan(lama.current), { dekat: setDekat, tiba: setRuang, sampai: () => sampai.current() }))
      .then((k) => {
        if (!k) return;
        if (batal) return k.hancur();
        kontrol.current = k; setSiap('ya');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { k.warga(false); setWarga(false); }
      }).catch((e) => { console.error(e); if (!batal) setSiap('gagal'); });
    return () => { batal = true; kontrol.current?.hancur(); kontrol.current = null; };
  }, []);

  const buka = ruang !== null || daftar;
  useEffect(() => { if (siap === 'ya') kontrol.current?.jeda(buka); }, [buka, siap]);

  // Kota diperbarui setelah pintu ditutup, supaya kenaikan tingkat terlihat.
  useEffect(() => {
    if (buka || siap !== 'ya') return;
    const dulu = lama.current; lama.current = data;
    kontrol.current?.tampilan(tampilan(data));
    for (const t of ['toko', 'gudang', 'bank'] as Tempat[]) if (data.tingkat[t].level > dulu.tingkat[t].level) {
      kontrol.current?.naik(t); setKabar(`${TEMPAT[t].nama} naik ke tingkat ${data.tingkat[t].level}.`);
    }
  }, [data, buka, siap]);

  useEffect(() => {
    if (siap !== 'ya') return;
    kontrol.current?.antar(kiriman?.rumah ?? null);
    if (!kiriman) return;
    const hitung = () => {
      const s = Math.ceil((kiriman.akhir - Date.now()) / 1000); setSisa(s);
      if (s <= 0) { setKiriman(null); setKabar('Waktu antar habis. Ambil paket baru di Pos.'); }
    };
    hitung(); const i = setInterval(hitung, 500); return () => clearInterval(i);
  }, [kiriman, siap]);

  useEffect(() => { if (!kabar) return; const i = setTimeout(() => setKabar(''), 7000); return () => clearTimeout(i); }, [kabar]);

  useEffect(() => {
    if (buka || !dekat) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Enter' && (document.activeElement === document.body || !document.activeElement)) { e.preventDefault(); setRuang(dekat); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [dekat, buka]);

  async function ambilPaket() {
    const rumah = Math.floor(Math.random() * RUMAH.length);
    const id = tamu ? 'tamu' : (await kirim<{ id: string }>('/api/kota/antar', { aksi: 'mulai', tujuan: rumah })).id;
    setRuang(null); setKiriman({ id, rumah, akhir: Date.now() + BATAS_ANTAR_DETIK * 1000 });
  }

  const tugas = [['jual', 'Catat satu penjualan'], ['kas', 'Catat uang masuk atau keluar'], ['antar', 'Antar satu paket']] as const;
  return (
    <main className="kota">
      <h1 className="sr">Peta {NAMA}</h1>
      <div ref={wadah} className="peta" role="img" aria-label="Peta kota. Semua tempat juga bisa dibuka lewat tombol Daftar tempat." />
      {siap !== 'ya' && <div className="peta-status" role="status">{siap === 'muat' ? <p>Membuka kota...</p>
        : <><p>Peta gagal dibuka di perangkat ini. Pembukuan tetap bisa dipakai.</p>{tamu ? <Link className="btn utama" href="/daftar">Buka toko</Link> : <Link className="btn utama" href="/app">Buka pembukuan</Link>}</>}</div>}

      <div className="hud-atas">
        <div className="plang"><b>{tamu ? NAMA : data.nama}</b><span>{data.koin} koin{tamu && ', mode tamu'}</span></div>
        <div className="hud-tombol">{tamu ? <><Link className="btn kecil utama" href="/daftar">Buka toko</Link><Link className="btn kecil" href="/masuk">Masuk</Link></>
          : <><Link className="btn kecil" href="/app">Mode cepat</Link><TombolKeluar kelas="btn kecil" /></>}</div>
      </div>

      <details className="tugas" open>
        <summary>Tugas hari ini</summary>
        <ul>{tugas.map(([k, n]) => <li key={k}><span aria-hidden="true">{data.tugas[k] ? '✓' : '○'}</span> <span className={data.tugas[k] ? 'batal' : ''}>{n}</span><span className="sr">{data.tugas[k] ? ' (selesai)' : ' (belum)'}</span></li>)}</ul>
      </details>

      <div className="hud-bawah">
        <div role="status" className={kabar ? 'kabar' : ''}>{kabar}</div>
        {kiriman && <div className="kabar antar">Antar ke rumah nomor {RUMAH[kiriman.rumah].no}. Sisa {sisa} detik. <button className="tautan" onClick={() => setKiriman(null)}>Batal antar</button></div>}
        {dekat && !buka && !kiriman && <button className="btn utama" onClick={() => setRuang(dekat)}>Masuk {TEMPAT[dekat].nama}</button>}
        <div className="alat">
          <button className="btn kecil" onClick={() => setDaftar(true)}>Daftar tempat</button>
          <button className="btn kecil" aria-label="Perkecil peta" onClick={() => kontrol.current?.zoom(-0.2)}>-</button>
          <button className="btn kecil" aria-label="Perbesar peta" onClick={() => kontrol.current?.zoom(0.2)}>+</button>
          <button className="btn kecil" aria-pressed={!warga} onClick={() => { kontrol.current?.warga(!warga); setWarga(!warga); }}>{warga ? 'Jeda warga' : 'Gerakkan warga'}</button>
        </div>
        <p className="petunjuk" hidden={!!kiriman}>Ketuk jalan atau bangunan untuk berjalan. <span>Di keyboard: WASD atau panah, Shift untuk lari, Enter untuk masuk.</span></p>
      </div>

      {daftar && <Dialog judul="Daftar tempat" tutup={() => setDaftar(false)}>
        <ul className="baris">{URUT.map((t) => { const g = t in data.tingkat ? data.tingkat[t as Tempat] : null; return (
          <li key={t}><div><b>{TEMPAT[t].nama}</b><div className="ket">{TEMPAT[t].guna}</div>
            {g && <div className="ket">Tingkat {g.level}, {g.berikut ? `${g.xp} dari ${g.berikut} XP` : `${g.xp} XP, tertinggi`}</div>}</div>
            <div className="tombol"><button className="btn kecil utama" aria-label={`Masuk ${TEMPAT[t].nama}`} onClick={() => { setDaftar(false); setRuang(t); }}>Masuk</button>
              <button className="btn kecil" aria-label={`Jalan ke ${TEMPAT[t].nama}`} onClick={() => { setDaftar(false); kontrol.current?.jalanKe(t); }}>Jalan ke sana</button></div></li>); })}</ul>
        <div className="aksi" style={{ marginTop: 16 }}><button className="btn" onClick={() => setDaftar(false)}>Tutup</button></div>
      </Dialog>}
      {ruang && <Ruang key={ruang} id={ruang} data={data} tamu={tamu} pindah={setRuang} segarkan={segarkan} ambilPaket={ambilPaket} />}
    </main>
  );
}

function Ruang({ id, data, tamu, pindah, segarkan, ambilPaket }: { id: IdTempat; data: DataKota; tamu: boolean; pindah: (t: IdTempat | null) => void; segarkan: () => Promise<void>; ambilPaket: () => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const coba = async (f: () => Promise<void>) => { setSibuk(true); setGalat(''); try { await f(); } catch (e) { setGalat((e as Error).message); } finally { setSibuk(false); } };
  const erp = id === 'toko' || id === 'gudang' || id === 'bank' || id === 'balai' || id === 'mitra' || id === 'kantor';
  const p = { onUbah: segarkan, judul: 'h2' as const };
  return (
    <dialog ref={ref} className={`ruang ${erp && !tamu ? '' : 'sempit'}`} aria-label={TEMPAT[id].nama} onCancel={(e) => { e.preventDefault(); pindah(null); }}>
      <div className="ruang-kepala"><b>{tamu ? NAMA : data.nama}</b><button className="btn kecil" onClick={() => pindah(null)}>Kembali ke kota</button></div>
      <div className="ruang-isi">
        <div className="pintu" aria-hidden="true" />
        {erp && tamu ? <div className="modul"><h2>{TEMPAT[id].guna}</h2><p>Bagian ini berisi data usaha, jadi perlu akun. Setelah toko dibuka, bangunan ini memakai nama Anda dan naik tingkat setiap kali pembukuannya dipakai.</p><div className="aksi"><Link className="btn" href="/masuk">Masuk</Link><Link className="btn utama" href="/daftar">Buka toko</Link></div></div>
          : erp && !BUKA[id](data.peran!) ? <Pintu id={id} data={data} />
          : id === 'toko' ? <Toko {...p} keGudang={<button className="btn utama" onClick={() => pindah('gudang')}>Isi gudang</button>} />
          : id === 'gudang' ? <Gudang {...p} /> : id === 'bank' ? <Bank {...p} />
          : id === 'balai' ? <Ringkasan {...p} buka={(t, label) => <button className="btn kecil" onClick={() => pindah(t)}>{label}</button>} />
          : id === 'pos' ? <div className="modul"><h2>Antar paket</h2><p>Bawa satu paket ke rumah yang ditunjuk panah merah dalam {BATAS_ANTAR_DETIK} detik. Upahnya {HADIAH_ANTAR} koin untuk membeli cat toko. Koin tidak bernilai uang.</p>
              {!tamu && <p>Sisa paket hari ini: {data.sisaAntar}.</p>}<div className="aksi"><button className="btn utama" disabled={sibuk || data.sisaAntar === 0} onClick={() => coba(ambilPaket)}>{data.sisaAntar === 0 ? 'Paket habis' : 'Ambil paket'}</button></div></div>
          : <div className="modul"><h2>Cat toko</h2><p>Anda punya {data.koin} koin. Cat yang sudah dibeli bisa dipakai lagi kapan saja.{tamu && ' Buka toko dulu untuk mengecat.'}</p>
              <ul className="baris">{(Object.keys(CAT) as KodeCat[]).map((k) => { const punya = data.cat_dimiliki.includes(k), kurang = CAT[k].harga - data.koin; return (
                <li key={k}><div className="contoh-cat"><span style={{ background: CAT[k].warna }} aria-hidden="true" /><div><b>{CAT[k].nama}</b><div className="ket">{punya ? 'Sudah dibeli' : `${CAT[k].harga} koin`}</div></div></div>
                  <button className="btn kecil" disabled={tamu || sibuk || data.cat === k || (!punya && kurang > 0)} aria-label={`${punya ? 'Pakai' : 'Beli'} ${CAT[k].nama}`} onClick={() => coba(async () => { await kirim('/api/kota', { cat: k }); await segarkan(); })}>
                    {data.cat === k ? 'Dipakai' : punya ? 'Pakai' : kurang > 0 ? `Kurang ${kurang} koin` : 'Beli dan pakai'}</button></li>); })}</ul></div>}
        {erp && !tamu && BUKA[id](data.peran!) && <Pintu id={id} data={data} />}
        {galat && <p className="galat" role="alert">{galat}</p>}
      </div>
    </dialog>
  );
}

/** Bangunan yang punya layar cepat, dan siapa yang boleh memakainya. Dua bangunan lain hanya berisi pintu ke modul. */
const BUKA: Record<string, (p: Peran) => boolean> = { toko: (p) => cocokHak(CEPAT.toko, p), gudang: (p) => cocokHak(CEPAT.gudang, p), bank: (p) => cocokHak(CEPAT.bank, p), balai: (p) => cocokHak(CEPAT.ringkasan, p), mitra: () => false, kantor: () => false };
const ISI_MODUL: Record<string, string[]> = { toko: ['penjualan', 'online'], gudang: ['inventori', 'pengadaan', 'produksi', 'logistik'], bank: ['keuangan'], balai: ['analitik', 'kendali'], mitra: ['pelanggan', 'penjualan'], kantor: ['sdm', 'proyek'] };
function Pintu({ id, data }: { id: IdTempat; data: DataKota }) {
  const modul = modulUntuk(data.peran!).filter((m) => ISI_MODUL[id].includes(m.id));
  return <section className="pintu-modul"><h2 className="sub">{BUKA[id](data.peran!) ? 'Pekerjaan lain di sini' : TEMPAT[id].nama}</h2>
    {modul.length === 0 ? <p className="kosong">Peran Anda tidak punya pekerjaan di bangunan ini.</p> : <div className="direktori">{modul.map((m) => <div key={m.id}><h3>{m.nama}</h3><ul>{m.layar.map((l) => <li key={l.id}><Link href={`/app/${m.id}/${l.id}`}>{l.nama}</Link></li>)}</ul></div>)}</div>}
    <Link className="btn" href="/app">Buka dashboard</Link></section>;
}
