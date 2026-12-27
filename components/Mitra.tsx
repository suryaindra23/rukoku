'use client';
import { useState } from 'react';
import { angka, rupiah, tanggalIni, tgl } from '@/lib/format';
import { Bidang1, kumpul, type Bidang, type R } from './erp/Isi';
import { Dialog, Form, kirim, Status, useData } from './ui';

const JENIS: Record<string, string> = { QT: 'Penawaran', SO: 'Pesanan', DO: 'Surat jalan', INV: 'Faktur', PO: 'Pesanan pembelian', BILL: 'Tagihan Anda' };
const ISI: Bidang[] = [{ n: 'nomor_vendor', l: 'Nomor tagihan' }, { n: 'jatuh', l: 'Jatuh tempo', t: 'tanggal', awal: () => tanggalIni(30) }, { n: 'baris', l: 'Yang ditagih', t: 'lanjut', sisa: (b) => b.bisa, harga: (b) => b.harga }, { n: 'ppn', l: 'Memuat PPN', t: 'cek' }];
type Data = { nama: string; usaha: string; jenis: 'vendor' | 'pelanggan'; dok: R[] };
export default function Mitra({ token }: { token: string }) {
  const { data, galat, muat } = useData<Data>(`/api/mitra/${token}`);
  const [tagih, setTagih] = useState<R | null>(null), [kabar, setKabar] = useState('');
  if (!data) return <main className="isi luar"><Status galat={galat} muat={muat} apa="Portal" /></main>;
  return <><header className="papan-toko"><h1>{data.usaha}</h1><p>Portal untuk {data.nama}</p></header><main className="isi luar modul"><p role="status" className="sukses">{kabar}</p>
    {data.dok.length === 0 ? <p className="kosong">Belum ada dokumen untuk Anda.</p> : <ul className="baris">{data.dok.map((d) => <li key={d.id}><div><b>{JENIS[d.jenis]} {d.no}</b><div className="ket">{tgl(d.tanggal)}, {d.status}{d.jatuh && `, ${d.jenis === 'PO' ? 'dijanjikan' : 'sampai'} ${tgl(d.jatuh)}`}{d.alasan && `. Alasan: ${d.alasan}`}</div><div className="ket">{d.baris.map((b: R) => `${angka(b.qty)} ${b.satuan} ${b.nama}`).join(', ')}</div></div>
      <div className="kanan">{d.total !== null && rupiah(d.total)}{d.sisa > 0 && <div className="ket">Sisa {rupiah(d.sisa)}</div>}</div>{data.jenis === 'vendor' && d.baris.some((b: R) => b.bisa > 0) && <div className="tombol"><button className="btn kecil utama" onClick={() => setTagih(d)}>Ajukan tagihan</button></div>}</li>)}</ul>}
    {tagih && <Dialog judul={`Tagihan untuk ${tagih.no}`} tutup={() => setTagih(null)}><Form tombol="Ajukan tagihan" tutup={() => setTagih(null)} aksi={async (f) => { await kirim(`/api/mitra/${token}`, { id: tagih.id, ...kumpul(ISI, f) }); setTagih(null); setKabar('Tagihan terkirim dan menunggu dicocokkan.'); await muat(); }}>{ISI.map((b) => <Bidang1 key={b.n} b={b} r={tagih} d={{}} />)}</Form></Dialog>}</main></>;
}
