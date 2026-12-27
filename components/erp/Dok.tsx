'use client';
import type { ReactNode } from 'react';
import { angka, rupiah, tgl } from '@/lib/format';
import { noDok, STATUS } from '@/lib/modul';
import type { R, Tindakan } from './Isi';

export type Kolom = { l: string; v: (r: R, d: R) => ReactNode; kanan?: boolean };
export type Tabel = { judul?: string; baris?: (d: R) => R[]; kolom: Kolom[]; aksi?: Tindakan[]; rinci?: (r: R, d: R) => ReactNode; kosong: ReactNode; cetak?: string };
export type Def = Tabel & { ket?: string; baru?: Tindakan[]; bulan?: boolean; atas?: (d: R, muat: () => void) => ReactNode; lain?: Tabel[]; tanpaTabel?: boolean };

const BURUK = new Set(['ditolak', 'selisih', 'batal', 'kalah']);
export const Cap = ({ s, nama }: { s: string; nama?: string }) => <span className={`cap ${BURUK.has(s) ? 'buruk' : ''}`}>{nama ?? STATUS[s] ?? s}</span>;
export const nomor = (r: R) => <b>{noDok(r.jenis, r.nomor)}</b>;
export const isiBaris = (r: R) => (r.baris as R[]).slice(0, 2).map((b) => `${angka(b.qty)} ${b.satuan} ${b.nama}`).join(', ') + (r.baris.length > 2 ? ` dan ${r.baris.length - 2} lagi` : '');

/** Rincian yang sama untuk semua dokumen. */
export function RinciDok({ r }: { r: R }) {
  const harga = r.jenis !== 'DO' && r.jenis !== 'MO' && r.jenis !== 'GR' && r.baris.some((b: R) => b.harga > 0);
  return <div className="form">
    <dl className="data">{([['Status', STATUS[r.status]], ['Mitra', r.kontak_nama], ['Tanggal', tgl(r.tanggal)], [r.jenis === 'QT' ? 'Berlaku sampai' : 'Target atau jatuh tempo', tgl(r.jatuh)], ['Dari dokumen', r.induk_no], ['Dibuat oleh', r.user_nama], ['Disetujui oleh', r.data.penyetuju], ['Surat jalan pemasok', r.data.surat_jalan], ['Nomor tagihan', r.data.nomor_vendor], ['Alamat', r.data.alamat], ['Alasan', r.data.alasan], ['Alasan ditolak', r.data.alasan_tolak], ['Sumber', r.data.sumber], ['Promo dipakai', r.data.promo?.join(', ')]] as [string, string | undefined][]).filter((x) => x[1]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
    {r.baris.length > 0 && <table className="tabel"><thead><tr><th scope="col">Barang</th><th scope="col">Jumlah</th>{harga && <><th scope="col">Harga</th><th scope="col">Nilai</th></>}</tr></thead>
      <tbody>{r.baris.map((b: R) => <tr key={b.id}><td>{b.nama}{b.selesai > 0 && b.selesai < b.qty && <div className="ket">Sudah {angka(b.selesai)}</div>}{b.retur > 0 && <div className="ket">Diretur {angka(b.retur)}</div>}</td><td>{angka(b.qty)} {b.satuan}</td>{harga && <><td>{rupiah(b.harga)}</td><td>{rupiah(Math.round(b.qty * b.harga))}</td></>}</tr>)}
        {harga && r.data.ppn > 0 && <tr><td colSpan={3}>PPN</td><td>{rupiah(r.data.ppn)}</td></tr>}{harga && r.data.ppn_n > 0 && <tr><td colSpan={3}>PPN</td><td>{rupiah(r.data.ppn_n)}</td></tr>}
        {harga && <tr className="jumlah"><td colSpan={3}>Total</td><td>{rupiah(r.total)}</td></tr>}{r.dibayar > 0 && <tr><td colSpan={3}>Sudah dibayar atau dipotong retur</td><td>{rupiah(r.dibayar)}</td></tr>}</tbody></table>}
    {r.data.beda?.length > 0 && <div className="peringatan"><b>Tidak cocok</b><ul>{r.data.beda.map((x: string) => <li key={x}>{x}</li>)}</ul></div>}
    {(r.data.ambil?.length ?? 0) > 0 && typeof r.data.ambil[0] === 'string' && <p className="redup">Diambil: {r.data.ambil.join(', ')}</p>}
  </div>;
}
