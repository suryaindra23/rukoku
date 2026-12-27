'use client';
import Link from 'next/link';
import { useState } from 'react';
import { angka, namaBulan, persen, rupiah, tgl, waktu } from '@/lib/format';
import { AKSI, boleh, MODUL, PERAN, type Peran } from '@/lib/modul';
import { kirim, Form } from '../ui';
import { Bidang1, kumpul, type Bidang, type R } from './Isi';

type Baris = { kode: string; nama: string; n: number };
const jml = (b: Baris[]) => b.reduce((a, x) => a + x.n, 0);
function Kelompok({ judul, isi, tanda, total }: { judul: string; isi: Baris[]; tanda: 1 | -1; total: string }) {
  return <><tr className="kel"><th scope="rowgroup" colSpan={2}>{judul}</th></tr>{isi.map((x) => <tr key={x.kode}><td>{x.nama}</td><td>{rupiah(x.n * tanda)}</td></tr>)}<tr className="jumlah"><td>{total}</td><td>{rupiah(jml(isi) * tanda)}</td></tr></>;
}
export function Laporan({ d }: { d: R }) {
  const l = d.laba as Baris[], n = d.neraca as Baris[], g = (b: Baris[], k: string) => b.filter((x) => x.kode.startsWith(k) && x.n);
  const laba = -jml(l), berjalan = -jml(n.filter((x) => x.kode >= '4')), harta = jml(g(n, '1')), kewajiban = -jml(g(n, '2')), modal = -jml(g(n, '3')) + berjalan;
  if (!n.length) return <p className="kosong">Belum ada transaksi sampai {namaBulan(d.bulan)}.</p>;
  return <div className="belah sama">
    <section><h2 className="sub">Laba rugi {namaBulan(d.bulan)}</h2><table className="tabel"><tbody>
      <Kelompok judul="Pendapatan" isi={g(l, '4')} tanda={-1} total="Jumlah pendapatan" /><Kelompok judul="Harga pokok dan selisih" isi={g(l, '5')} tanda={1} total="Jumlah harga pokok" /><Kelompok judul="Biaya" isi={g(l, '6')} tanda={1} total="Jumlah biaya" />
      <tr className="akhir"><td>{laba < 0 ? 'Rugi bersih' : 'Laba bersih'}</td><td>{rupiah(laba)}</td></tr></tbody></table></section>
    <section><h2 className="sub">Neraca akhir {namaBulan(d.bulan)}</h2><table className="tabel"><tbody>
      <Kelompok judul="Harta" isi={g(n, '1')} tanda={1} total="Jumlah harta" /><Kelompok judul="Utang" isi={g(n, '2')} tanda={-1} total="Jumlah utang" />
      <Kelompok judul="Modal" isi={[...g(n, '3'), { kode: 'laba', nama: 'Laba ditahan dan berjalan', n: -berjalan }]} tanda={-1} total="Jumlah modal" />
      <tr className="akhir"><td>Utang ditambah modal</td><td>{rupiah(kewajiban + modal)}</td></tr></tbody></table>
      <p className={harta === kewajiban + modal ? 'redup' : 'galat'} style={{ marginTop: 8 }}>{harta === kewajiban + modal ? 'Neraca seimbang.' : `Neraca beda ${rupiah(harta - kewajiban - modal)}. Hubungi pengelola aplikasi.`}</p></section></div>;
}

const EMBER = ['Belum jatuh tempo', '1 sampai 30 hari', '31 sampai 60 hari', 'Lebih dari 60 hari'];
export function UtangPiutang({ d }: { d: R }) {
  const lewat = (r: R) => (r.jatuh ? Math.round((Date.parse(d.hari) - Date.parse(r.jatuh)) / 86400e3) : 0), ember = (r: R) => { const n = lewat(r); return n <= 0 ? 0 : n <= 30 ? 1 : n <= 60 ? 2 : 3; };
  return <div className="belah sama">{([['Piutang, uang yang akan masuk', d.piutang, '/app/penjualan/inv', 'Terima pelunasan'], ['Utang, uang yang harus keluar', d.utang, '/app/pengadaan/bill', 'Bayar pemasok']] as [string, R[], string, string][]).map(([judul, isi, ke, label]) => <section key={judul}><h2 className="sub">{judul}</h2>
    {isi.length === 0 ? <p className="kosong">Tidak ada.</p> : <><table className="tabel"><thead><tr><th scope="col">Umur</th><th scope="col">Dokumen</th><th scope="col">Sisa</th></tr></thead><tbody>{EMBER.map((e, i) => { const x = isi.filter((r) => ember(r) === i); return <tr key={e}><td>{e}</td><td>{x.length}</td><td className={i > 0 && x.length ? 'galat' : ''}>{rupiah(x.reduce((a, r) => a + r.sisa, 0))}</td></tr>; })}<tr className="jumlah"><td>Jumlah</td><td>{isi.length}</td><td>{rupiah(isi.reduce((a, r) => a + r.sisa, 0))}</td></tr></tbody></table>
      <ul className="baris" style={{ marginTop: 16 }}>{isi.map((r) => <li key={r.id}><div><b>{r.nama}</b><div className="ket">{r.no}{r.jatuh && `, jatuh tempo ${tgl(r.jatuh)}`}{lewat(r) > 0 && <span className="galat">, lewat {lewat(r)} hari</span>}</div></div><div className="kanan">{rupiah(r.sisa)}</div></li>)}</ul>
      <div className="aksi" style={{ marginTop: 12 }}>{ke.includes('inv') && isi.some((r) => !r.dok) && <Link className="btn kecil" href="/app/bank">Utang nota kasir</Link>}<Link className="btn kecil" href={ke}>{label}</Link></div></>}</section>)}</div>;
}
export function TutupBuku({ d }: { d: R }) {
  return <section><h2 className="sub">Pemeriksaan {namaBulan(d.bulan)}</h2>{d.terkunci && <p className="kabar">Bulan ini sudah dikunci.</p>}{d.berjalan && <p className="redup">Bulan ini masih berjalan. Kuncinya baru bisa dipasang bulan depan.</p>}
    <ul className="baris">{d.periksa.map((x: R) => <li key={x.apa}><div><b>{x.apa}</b><div className="ket">{x.ket}</div></div><div className={`kanan ${x.ok ? 'sukses' : x.wajib ? 'galat' : ''}`}>{x.ok ? 'Beres' : x.wajib ? 'Wajib dibereskan' : 'Disarankan'}</div>
      {!x.ok && x.layar && <div className="tombol"><Link className="btn kecil" href={`/app/${MODUL.find((m) => m.layar.some((l) => l[0] === x.layar))!.id}/${x.layar}`}>Bereskan</Link></div>}</li>)}</ul></section>;
}
export function MesinSibuk({ mesin }: { mesin: { nama: string; jam: number; kapasitas: number }[] }) {
  return mesin.length > 0 && <dl className="data papan-kecil">{mesin.map((m) => <div key={m.nama}><dt>{m.nama}</dt><dd>{angka(m.jam)} jam antre</dd><small>Kira-kira {angka(Math.ceil(m.jam / m.kapasitas))} hari kerja, {angka(m.kapasitas)} jam sehari</small></div>)}</dl>;
}
const POS_SLIP: [string, string, (s: R) => number][] = [['Gaji pokok', 'plus', (s) => s.pokok], ['Tunjangan', 'plus', (s) => s.tunjangan], ['Lembur', 'plus', (s) => s.lembur], ['Komisi', 'plus', (s) => s.komisi], ['Potongan izin', 'minus', (s) => -s.potongan], ['BPJS karyawan', 'minus', (s) => -s.potPekerja], ['PPh 21', 'minus', (s) => -s.pph]];
export function Slip({ slip }: { slip: R[] }) {
  return <div className="form">{slip.map((s, i) => <section key={s.id + i}><h3 className="sub">{s.nama ?? namaBulan(s.bulan)}{s.nama && s.bulan ? `, ${namaBulan(s.bulan)}` : ''}</h3>
    <table className="tabel"><tbody>{POS_SLIP.map(([n, , f]) => [n, f(s)] as const).filter(([, v]) => v).map(([n, v]) => <tr key={n}><td>{n}</td><td>{rupiah(v)}</td></tr>)}<tr className="jumlah"><td>Diterima</td><td>{rupiah(s.bersih)}</td></tr></tbody></table>
    <p className="ket">Hadir {s.hadir} hari. BPJS yang ditanggung usaha {rupiah(s.bebanKantor)}.</p>{s.kurangRiwayat && <p className="galat">Gaji bulan sebelumnya tidak lengkap di aplikasi, jadi hitungan PPh 21 Desember perlu diperiksa manual.</p>}</section>)}</div>;
}
export function Saya({ d, muat }: { d: R; muat: () => void }) {
  const [galat, setGalat] = useState(''), [sibuk, setSibuk] = useState(false);
  if (d.tanpa) return <div className="kosong"><p>Akun Anda belum dihubungkan ke data karyawan. Minta HR mengisi email akun Anda di Data karyawan.</p></div>;
  const absen = async (a: string) => { setSibuk(true); setGalat(''); try { await kirim(`/api/erp/${a}`); await muat(); } catch (e) { setGalat((e as Error).message); } setSibuk(false); };
  return <><section className="papan"><p>Halo, {d.nama}.{d.shift && ` Shift ${d.shift}.`}</p>
    <strong className="sedang">{!d.absen ? 'Belum absen hari ini' : d.absen.pulang ? 'Sudah pulang' : 'Sedang bekerja'}</strong>
    {d.absen && <p>Masuk {waktu(d.absen.masuk)}{d.absen.pulang && `, pulang ${waktu(d.absen.pulang)}`}</p>}<p>Sisa cuti tahun ini {d.sisaCuti} hari.</p>
    {!d.absen?.pulang && <div><button className="btn utama" disabled={sibuk} onClick={() => absen(d.absen ? 'absen.pulang' : 'absen.masuk')}>{d.absen ? 'Absen pulang' : 'Absen masuk'}</button></div>}{galat && <p role="alert">{galat}</p>}</section>
    {d.slip.length > 0 && <details><summary>Slip gaji saya</summary><Slip slip={d.slip} /></details>}</>;
}
export function Simulasi({ d }: { d: R }) {
  const [v, setV] = useState({ harga: 0, jumlah: 0, modal: 0, biaya: 0 });
  if (!d.omzet) return <p className="kosong">Simulasi butuh data penjualan bulan ini atau bulan lalu.</p>;
  const f = (n: number) => 1 + n / 100, omzet = d.omzet * f(v.harga) * f(v.jumlah), hpp = d.hpp * f(v.jumlah) * f(v.modal), beban = d.beban * f(v.biaya), laba = omzet - hpp - beban + d.lain, asal = d.omzet - d.hpp - d.beban + d.lain;
  return <div className="belah sama"><div className="form">{([['harga', 'Harga jual'], ['jumlah', 'Jumlah terjual'], ['modal', 'Harga beli barang'], ['biaya', 'Biaya usaha']] as const).map(([k, n]) => <div className="isian" key={k}><label htmlFor={k}>{n}: {v[k] > 0 ? '+' : ''}{v[k]}%</label><input id={k} type="range" min={-50} max={50} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} /></div>)}<button className="btn" onClick={() => setV({ harga: 0, jumlah: 0, modal: 0, biaya: 0 })}>Kembalikan ke nol</button></div>
    <section className="papan"><p>Perkiraan laba, berangkat dari {namaBulan(d.bulan)}</p><strong>{rupiah(laba)}</strong><p>{laba === asal ? 'Sama dengan catatan sekarang.' : `${laba > asal ? 'Naik' : 'Turun'} ${rupiah(Math.abs(laba - asal))} dari ${rupiah(asal)}.`}</p><p>Penjualan {rupiah(omzet)}, harga pokok {rupiah(hpp)}, biaya {rupiah(beban)}. Margin bersih {persen(omzet ? laba / omzet : 0)}.</p></section></div>;
}
export function Hak() {
  const [p, setP] = useState<Peran>('manajer');
  const bisa = Object.entries(AKSI).filter(([a]) => boleh(a, p) && !['online.pesan', 'portal.tagih', 'tim.gabung'].includes(a)), lihat = MODUL.map((m) => ({ nama: m.nama, layar: m.layar.filter((l) => l[2] === ('semua' as unknown) || p === 'pemilik' || (l[2] as unknown as string[]).includes(p)) })).filter((m) => m.layar.length);
  return <><fieldset className="pilih"><legend>Lihat hak untuk peran</legend>{(Object.keys(PERAN) as Peran[]).map((k) => <label key={k}><input type="radio" name="p" checked={p === k} onChange={() => setP(k)} /><span>{PERAN[k]}</span></label>)}</fieldset>
    <div className="belah sama"><section><h2 className="sub">Bisa membuka</h2><ul className="baris">{lihat.map((m) => <li key={m.nama}><div><b>{m.nama}</b><div className="ket">{m.layar.map((l) => l[1]).join(', ')}</div></div></li>)}</ul></section>
      <section><h2 className="sub">Bisa melakukan</h2><ul className="titik">{bisa.map(([a, x]) => <li key={a}>{x[0]}</li>)}</ul></section></div></>;
}
const fSetelan: Bidang[] = [{ n: 'batas_setuju', l: 'Batas persetujuan manajer', t: 'rupiah', bantuan: 'Permintaan barang di atas nilai ini harus disetujui pemilik.' }, { n: 'pkp', l: 'Usaha ini PKP dan memungut PPN', t: 'cek' }, { n: 'ppn', l: 'Tarif PPN (%)', t: 'angka' }, { n: 'pph_op', l: 'Usaha milik orang pribadi', t: 'cek', bantuan: ' Omzet Rp500 juta pertama dalam setahun bebas PPh final.' }, { n: 'online', l: 'Buka toko online untuk umum', t: 'cek' }];
export function SetelanUsaha({ d, muat }: { d: R; muat: () => void }) {
  const [ok, setOk] = useState(false);
  return <div style={{ maxWidth: 480 }}><Form tombol="Simpan setelan" aksi={async (f) => { setOk(false); await kirim('/api/erp/setelan.simpan', kumpul(fSetelan, f)); setOk(true); await muat(); }}>{fSetelan.map((b) => <Bidang1 key={b.n} b={b} r={d} d={d} />)}</Form><p role="status" className="sukses">{ok && 'Setelan tersimpan.'}</p>{d.online && d.slug && <p>Alamat toko online: <a href={`/t/${d.slug}`}>/t/{d.slug}</a></p>}</div>;
}
