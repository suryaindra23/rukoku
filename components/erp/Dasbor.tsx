'use client';
import Link from 'next/link';
import { angka, namaBulan, rupiah, tgl } from '@/lib/format';
import { cocokHak, CEPAT, MODUL, modulUntuk, PERAN, type Peran } from '@/lib/modul';
import type { Dasbor as Data } from '@/lib/srv/dasbor';
import { Status, useData } from '../ui';

export const keLayar = (l: string) => `/app/${MODUL.find((m) => m.layar.some((x) => x[0] === l))!.id}/${l}`;

function Grafik({ hari }: { hari: { hari: string; omzet: number; hpp: number; nota: number }[] }) {
  const maks = Math.max(...hari.map((h) => h.omzet)), total = hari.reduce((a, h) => a + h.omzet, 0);
  return <section><h2 className="sub">Penjualan 30 hari terakhir</h2>
    {maks <= 0 ? <p className="kosong">Belum ada penjualan. Grafik terisi setelah nota atau faktur pertama.</p> : <>
      <p className="redup">Jumlah {rupiah(total)}, hari tertinggi {rupiah(maks)}.</p>
      <div className="grafik bulan30">{hari.map((h, i) => <button type="button" className="batang" key={h.hari} aria-label={`${tgl(h.hari)}: ${rupiah(h.omzet)}, ${h.nota} nota`}>
        <span className="tip" aria-hidden="true">{tgl(h.hari)}: {rupiah(h.omzet)}</span><span className="ruang"><span className="isi-batang" style={{ height: `${(Math.max(0, h.omzet) / maks) * 100}%` }} /></span><span className="tik">{(29 - i) % 7 === 0 ? (i === 29 ? 'Kini' : `${+h.hari.slice(8)}/${+h.hari.slice(5, 7)}`) : ''}</span></button>)}</div>
      <details><summary>Lihat sebagai tabel</summary><table className="tabel"><thead><tr><th scope="col">Tanggal</th><th scope="col">Nota dan faktur</th><th scope="col">Penjualan</th></tr></thead><tbody>{hari.filter((h) => h.nota || h.omzet).reverse().map((h) => <tr key={h.hari}><td>{tgl(h.hari)}</td><td>{h.nota}</td><td>{rupiah(h.omzet)}</td></tr>)}</tbody></table></details></>}</section>;
}

export default function Dasbor({ peran }: { peran: Peran }) {
  const { data: d, galat, muat } = useData<Data>('/api/erp/dasbor');
  if (!d) return <Status galat={galat} muat={muat} apa="Dashboard" />;
  const giliran = d.alur.flatMap((a) => a.tahap.filter((t) => t.giliran)), tugas = giliran.reduce((a, t) => a + t.n, 0), a = d.angka, belum = d.siap.filter((s) => !s.ok);
  return <div className="modul">
    <section className="papan depan-papan"><div>
      {a ? <><h1>{a.laba.bersih < 0 ? 'Rugi' : 'Laba'} {namaBulan(d.bulan)}</h1><strong>{rupiah(a.laba.bersih)}</strong><p>Penjualan {rupiah(a.laba.omzet)}{a.labaLalu !== null && `. Bulan lalu ${a.labaLalu < 0 ? 'rugi' : 'laba'} ${rupiah(Math.abs(a.labaLalu))}`}.</p></>
        : <><h1>Tugas Anda, {d.nama}</h1><strong>{tugas}</strong><p>{tugas ? 'pekerjaan menunggu diselesaikan.' : 'Tidak ada yang menunggu Anda sekarang.'} Masuk sebagai {PERAN[d.peran]}.</p></>}</div>
      {a && <dl><div><dt>Uang usaha</dt><dd><Link href="/app/bank">{rupiah(a.uang)}</Link></dd></div><div><dt>Piutang</dt><dd><Link href={keLayar('utangpiutang')}>{rupiah(a.piutang)}</Link></dd></div><div><dt>Utang ke pemasok</dt><dd><Link href={keLayar('utangpiutang')}>{rupiah(a.utang)}</Link></dd></div><div><dt>Nilai stok</dt><dd><Link href={keLayar('stoklokasi')}>{rupiah(a.stok)}</Link></dd></div></dl>}
    </section>
    {belum.length > 0 && <section><h2 className="sub">Siapkan data dasar</h2><ol className="siap">{d.siap.map((s) => <li key={s.layar} className={s.ok ? 'beres' : ''}><Link href={('tautan' in s && s.tautan) || keLayar(s.layar)}>{s.teks}</Link><span>{s.ok ? 'Sudah' : 'Belum'}</span></li>)}</ol></section>}
    {d.alur.length > 0 && <section><h2 className="sub">Alur kerja</h2><p className="redup" style={{ marginBottom: 12 }}>Angka menunjukkan pekerjaan yang berhenti di tiap tahap. Yang kuning giliran Anda.</p>
      <div className="alur">{d.alur.map((x) => <div className="jalur" key={x.nama}><h3>{x.nama}</h3><ol>{x.tahap.map((t) => <li key={t.nama}><Link href={keLayar(t.layar)} className={t.giliran ? 'giliran' : t.n ? 'ada' : ''}><b>{t.n}</b><span>{t.nama}{t.giliran && <span className="sr">, giliran Anda</span>}</span></Link></li>)}</ol></div>)}</div></section>}
    <div className="belah">{a && <Grafik hari={a.hari} />}
      <section><h2 className="sub">Perlu diperhatikan</h2>{d.awas.length === 0 ? <p className="kosong">Tidak ada peringatan.</p> : <ul className="baris">{d.awas.map((w) => <li key={w.teks}><div><b className="galat">{angka(w.n)}</b> {w.teks}</div><Link className="btn kecil" href={keLayar(w.layar)}>Lihat</Link></li>)}</ul>}</section></div>
    <section><h2 className="sub">Semua modul</h2><div className="direktori">{modulUntuk(peran).map((m) => <div key={m.id}><h3>{m.nama}</h3><ul>{m.layar.map((l) => <li key={l.id}><Link href={`/app/${m.id}/${l.id}`}>{l.nama}</Link></li>)}</ul></div>)}
      {(['toko', 'gudang', 'bank'] as const).some((c) => cocokHak(CEPAT[c], peran)) && <div><h3>Mode cepat</h3><ul>{([['toko', 'Kasir'], ['gudang', 'Stok barang'], ['bank', 'Kas']] as const).filter(([c]) => cocokHak(CEPAT[c], peran)).map(([c, n]) => <li key={c}><Link href={`/app/${c}`}>{n}</Link></li>)}</ul></div>}</div></section>
  </div>;
}
