'use client';
import { useState } from 'react';
import { rupiah } from '@/lib/format';
import { NAMA } from '@/lib/brand';
import { Form, Isian, kirim, Status, useData } from './ui';

type Data = { nama: string; barang: { id: string; nama: string; satuan: string; harga: number; ada: boolean }[] };
export default function TokoOnline({ slug }: { slug: string }) {
  const { data, galat, muat } = useData<Data>(`/api/toko/${slug}`);
  const [isi, setIsi] = useState<Record<string, number>>({}), [nomor, setNomor] = useState('');
  if (!data) return <main className="isi luar"><Status galat={galat} muat={muat} apa="Toko" /></main>;
  const pilih = data.barang.filter((b) => isi[b.id] > 0), total = pilih.reduce((a, b) => a + isi[b.id] * b.harga, 0);
  const atur = (id: string, n: number) => setIsi((s) => ({ ...s, [id]: Math.max(0, Math.min(1000, n)) }));
  return <><header className="papan-toko"><h1>{data.nama}</h1></header><main className="isi luar modul">
    {nomor ? <section className="kosong"><h2 className="sub">Pesanan {nomor} terkirim</h2><p>Belum ada pembayaran. {data.nama} akan menghubungi nomor Anda untuk memastikan harga, stok, dan cara bayar.</p><button className="btn" onClick={() => { setNomor(''); setIsi({}); }}>Pesan lagi</button></section>
      : data.barang.length === 0 ? <p className="kosong">Toko ini belum memajang barang.</p>
      : <div className="kasir"><section><h2 className="sub">Barang</h2><ul className="baris">{data.barang.map((b) => <li key={b.id}><div><b>{b.nama}</b><div className="ket">{rupiah(b.harga)} per {b.satuan}{!b.ada && ', perlu dipesan dulu'}</div></div>
          <div className="takar"><button aria-label={`Kurangi ${b.nama}`} disabled={!isi[b.id]} onClick={() => atur(b.id, (isi[b.id] ?? 0) - 1)}>-</button><input aria-label={`Jumlah ${b.nama}`} inputMode="numeric" value={isi[b.id] ?? 0} onChange={(e) => atur(b.id, Number(e.target.value.replace(/\D/g, '')))} /><button aria-label={`Tambah ${b.nama}`} onClick={() => atur(b.id, (isi[b.id] ?? 0) + 1)}>+</button></div></li>)}</ul></section>
        <section className="nota"><h2 className="sub">Pesanan Anda</h2>{pilih.length === 0 ? <p className="redup">Pilih barang dulu.</p> : <><ul>{pilih.map((b) => <li key={b.id}><span>{isi[b.id]} {b.satuan} {b.nama}</span><b>{rupiah(isi[b.id] * b.harga)}</b></li>)}</ul><p className="total"><span>Perkiraan</span><strong>{rupiah(total)}</strong></p>
          <Form tombol="Kirim pesanan" aksi={async (f) => { const r = await kirim<{ nomor: string }>(`/api/toko/${slug}`, { nama: f.nama, telepon: f.telepon, isi: pilih.map((b) => ({ produk: b.id, qty: isi[b.id] })) }); setNomor(r.nomor); }}><Isian label="Nama" name="nama" autoComplete="name" required maxLength={80} /><Isian label="Nomor telepon" name="telepon" type="tel" autoComplete="tel" required bantuan="Hanya dilihat toko ini untuk menghubungi Anda." /></Form></>}</section></div>}
    <p className="redup">Halaman ini dibuat dengan {NAMA}.</p></main></>;
}
