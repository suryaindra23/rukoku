'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cocokHak, CEPAT, modulUntuk, PERAN, type Peran } from '@/lib/modul';
import { Dialog, kirim } from './ui';

export function TombolKeluar({ kelas }: { kelas: string }) {
  const [galat, setGalat] = useState(false);
  return <button className={kelas} onClick={() => kirim('/api/keluar').then(() => { location.href = '/'; }, () => setGalat(true))}>{galat ? 'Gagal, ulangi' : 'Keluar'}</button>;
}

function DaftarModul({ peran, jalur }: { peran: Peran; jalur: string }) {
  const modul = modulUntuk(peran), kel = [...new Set(modul.map((m) => m.kel))];
  return <>{kel.map((k) => <div key={k}><h2>{k}</h2><ul>{modul.filter((m) => m.kel === k).map((m) => <li key={m.id}><Link href={`/app/${m.id}/${m.layar[0].id}`} aria-current={jalur.startsWith(`/app/${m.id}/`) ? 'true' : undefined}>{m.nama}</Link></li>)}</ul></div>)}</>;
}

export default function Kerangka({ usaha, usahaId, nama, peran, lain, children }: { usaha: string; usahaId: string; nama: string; peran: Peran; lain: { id: string; nama: string }[]; children: React.ReactNode }) {
  const jalur = usePathname(), [buka, setBuka] = useState(false);
  useEffect(() => setBuka(false), [jalur]);
  const cepat = ([['toko', 'Kasir'], ['gudang', 'Stok'], ['bank', 'Kas']] as const).filter(([c]) => cocokHak(CEPAT[c], peran)).map(([c, n]) => [`/app/${c}`, n]);
  const utama = [['/app', 'Dashboard'], ...cepat, ...(cepat.length < 3 ? [['/app/sdm/saya', 'Absen']] : [])];
  const tautan = utama.map(([h, n]) => <Link key={h} href={h} aria-current={jalur === h ? 'page' : undefined}>{n}</Link>);
  const akun = <>
    {lain.length > 1 && <div className="isian"><label htmlFor="usaha">Pindah usaha</label><select id="usaha" value={usahaId} onChange={(e) => kirim('/api/usaha', { usaha: e.target.value }).then(() => { location.href = '/app'; }, () => location.reload())}>{lain.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select></div>}
    <p className="siapa">{nama}<br /><span>{PERAN[peran]}</span></p><Link className="tautan-putih" href="/kota">Ke kota</Link><TombolKeluar kelas="tautan-putih" /></>;
  return <div className="kerangka">
    <a href="#isi" className="lompat">Lewati menu</a>
    <header className="samping"><Link className="nama" href="/app">{usaha}</Link>
      <nav className="menu-samping" aria-label="Menu utama"><div className="cepat">{tautan}</div><DaftarModul peran={peran} jalur={jalur} /></nav><div className="kaki-samping">{akun}</div></header>
    <main className="isi" id="isi">{children}</main>
    <nav className="menu-bawah" aria-label="Menu cepat">{tautan}<button aria-haspopup="dialog" onClick={() => setBuka(true)}>Menu</button></nav>
    {buka && <Dialog judul="Menu" tutup={() => setBuka(false)}><nav className="menu-lembar" aria-label="Semua modul"><DaftarModul peran={peran} jalur={jalur} /></nav><div className="kaki-lembar">{akun}<button className="btn" onClick={() => setBuka(false)}>Tutup menu</button></div></Dialog>}
  </div>;
}
