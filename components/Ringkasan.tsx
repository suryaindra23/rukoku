'use client';
import type { ReactNode } from 'react';
import { angka, rupiah } from '@/lib/format';
import type { Piutang } from './Bank';
import { Status, useData, type PropModul } from './ui';

type Data = {
  hari: { hari: string; omzet: number; hpp: number; nota: number }[]; saldo: { kas: number; bank: number }; produk: number;
  piutang: Piutang[]; menipis: { id: string; nama: string; satuan: string; stok: number }[];
};
export type Buka = (t: 'toko' | 'gudang' | 'bank', label: string) => ReactNode;

const nama = (h: string, gaya: 'short' | 'long') => new Date(h + 'T12:00:00').toLocaleDateString('id-ID', { weekday: gaya });

export default function Ringkasan({ judul: H = 'h1', buka }: PropModul & { buka: Buka }) {
  const { data, galat, muat } = useData<Data>('/api/ringkasan');
  if (!data) return <Status galat={galat} muat={muat} apa="Ringkasan" />;
  const kini = data.hari[6], maks = Math.max(...data.hari.map((h) => h.omzet));
  const utang = data.piutang.reduce((a, p) => a + p.sisa, 0);
  return (
    <div className="modul">
      <section className="papan">
        <H style={{ fontSize: '1.5rem' }}>Untung kotor hari ini</H>
        <strong>{rupiah(kini.omzet - kini.hpp)}</strong>
        <p>{kini.nota ? `Dari ${kini.nota} nota senilai ${rupiah(kini.omzet)}.` : 'Belum ada nota hari ini.'} Uang usaha {rupiah(data.saldo.kas + data.saldo.bank)}.</p>
      </section>
      <div className="belah">
        <section>
          <h3 className="sub">Yang perlu dibereskan</h3>
          {data.produk === 0 ? <div className="kosong"><p>Toko belum punya barang. Isi gudang dulu supaya kasir bisa dipakai.</p>{buka('gudang', 'Isi gudang')}</div>
            : data.menipis.length === 0 && data.piutang.length === 0 ? <div className="kosong"><p>Stok aman dan tidak ada utang pelanggan.</p>{buka('toko', 'Buka kasir')}</div>
            : <ul className="baris">
                {data.menipis.map((m) => <li key={m.id}><div><b>{m.nama}</b><div className="ket galat">{m.stok === 0 ? 'Stok habis' : `Tinggal ${angka(m.stok)} ${m.satuan}`}</div></div>{buka('gudang', 'Isi stok')}</li>)}
                {data.piutang.length > 0 && <li><div><b>{rupiah(utang)} belum dibayar</b><div className="ket">{data.piutang.length} nota utang, paling lama atas nama {data.piutang[0].pelanggan}</div></div>{buka('bank', 'Lihat utang')}</li>}
              </ul>}
        </section>
        <section>
          <h3 className="sub">Penjualan 7 hari terakhir</h3>
          {maks === 0 ? <p className="kosong">Belum ada penjualan minggu ini. Grafik terisi setelah nota pertama.</p> : <>
            <div className="grafik">{data.hari.map((h, i) => (
              <button type="button" className="batang" key={h.hari} aria-label={`${nama(h.hari, 'long')}: ${rupiah(h.omzet)}, ${h.nota} nota`}>
                <span className="tip" aria-hidden="true">{rupiah(h.omzet)}, {h.nota} nota</span>
                <span className="ruang"><span className="isi-batang" style={{ height: `${(h.omzet / maks) * 100}%` }} /></span>
                <span>{i === 6 ? <b>Hari ini</b> : nama(h.hari, 'short')}</span>
              </button>))}</div>
            <details><summary>Lihat sebagai tabel</summary>
              <table className="tabel"><thead><tr><th scope="col">Hari</th><th scope="col">Nota</th><th scope="col">Penjualan</th></tr></thead>
                <tbody>{data.hari.map((h) => <tr key={h.hari}><td>{nama(h.hari, 'long')}</td><td>{h.nota}</td><td>{rupiah(h.omzet)}</td></tr>)}</tbody></table></details></>}
        </section>
      </div>
    </div>
  );
}
