'use client';
import { useEffect, useState } from 'react';
import { tanggalIni } from '@/lib/format';
import { boleh, noDok, type Peran } from '@/lib/modul';
import { Dialog, Status, useData } from '../ui';
import { DialogAksi, type Hasil, type R, type Tindakan } from './Isi';
import { LAYAR } from './daftar';
import type { Tabel } from './Dok';

function Bagian({ t, d, peran, buka }: { t: Tabel; d: R; peran: Peran; buka: (x: Tindakan, r: R) => void }) {
  const [cari, setCari] = useState(''), [tindak, setTindak] = useState(false), [lihat, setLihat] = useState<R | null>(null);
  const semua: R[] = t.baris ? t.baris(d) : d.rows ?? [];
  const aksi = (r: R) => (t.aksi ?? []).filter((x) => boleh(x.a, peran) && (!x.bila || x.bila(r, d)));
  const bergerak = !!t.aksi?.some((x) => x.bila && x.utama), perlu = bergerak ? semua.filter((r) => aksi(r).some((x) => x.utama)).length : 0;
  const rows = semua.filter((r) => (!cari || JSON.stringify(r).toLowerCase().includes(cari.toLowerCase())) && (!tindak || aksi(r).some((x) => x.utama)));
  const adaAksi = !!t.rinci || semua.some((r) => aksi(r).length);
  return <section>
    {t.judul && <h2 className="sub">{t.judul}</h2>}
    {semua.length === 0 ? <div className="kosong">{t.kosong}</div> : <>
      {(semua.length > 6 || perlu > 0) && <div className="saring">
        {semua.length > 6 && <input type="search" aria-label="Cari di daftar ini" placeholder="Cari" value={cari} onChange={(e) => setCari(e.target.value)} />}
        {perlu > 0 && <label className="centang"><input type="checkbox" checked={tindak} onChange={(e) => setTindak(e.target.checked)} />Hanya yang menunggu saya ({perlu})</label>}</div>}
      {rows.length === 0 ? <p className="kosong">Tidak ada yang cocok dengan saringan ini.</p>
        : <table className="lembar"><thead><tr>{t.kolom.map((k) => <th key={k.l} scope="col" className={k.kanan ? 'ka' : ''}>{k.l}</th>)}{adaAksi && <th scope="col"><span className="sr">Tindakan</span></th>}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r.id ?? i}>{t.kolom.map((k) => <td key={k.l} data-l={k.l} className={k.kanan ? 'ka' : ''}><div>{k.v(r, d)}</div></td>)}
            {adaAksi && <td className="tindakan"><div>{aksi(r).map((x) => <button key={x.a + String(x.judul)} className={`btn kecil ${x.utama ? 'utama' : ''} ${x.bahaya ? 'bahaya' : ''}`} onClick={() => buka(x, r)}>{typeof x.label === 'function' ? x.label(r) : x.label}</button>)}
              {t.rinci && <button className="btn kecil" onClick={() => setLihat(r)}>Rincian</button>}</div></td>}</tr>)}</tbody></table>}</>}
    {lihat && <Dialog judul={lihat.nomor && lihat.jenis ? `${t.cetak ?? 'Dokumen'} ${noDok(lihat.jenis, lihat.nomor)}` : lihat.nama ?? 'Rincian'} tutup={() => setLihat(null)}>
      {t.rinci!(lihat, d)}<div className="aksi" style={{ marginTop: 16 }}><button className="btn" onClick={() => setLihat(null)}>Kembali</button>{t.cetak && <button className="btn" onClick={() => window.print()}>Cetak</button>}</div></Dialog>}
  </section>;
}

export default function Layar({ id, nama, peran }: { id: string; nama: string; peran: Peran }) {
  const def = LAYAR[id];
  const [bulan, setBulan] = useState('');
  const { data, galat, muat } = useData<R>(`/api/erp/${id}${bulan ? `?bulan=${bulan}` : ''}`);
  const [buka, setBuka] = useState<{ x: Tindakan; r: R } | null>(null), [kabar, setKabar] = useState<Hasil | null>(null), [salin, setSalin] = useState('');
  // Di HP deret tab bisa digeser; tampilkan tab yang sedang dibuka.
  useEffect(() => { document.querySelector('.tab [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, []);
  const pakai = (x: Tindakan, r: R) => { setKabar(null); setBuka({ x, r }); };
  async function selesai(h: Hasil, apa: string) {
    setBuka(null); setSalin('');
    setKabar({ pesan: h.pesan ?? `${apa}: berhasil${typeof h.nomor === 'string' ? `, nomor ${h.nomor}` : ''}.`, tautan: h.tautan && location.origin + h.tautan });
    await muat();
  }
  const baru = (def.baru ?? []).filter((x) => boleh(x.a, peran) && (!data || !x.bila || x.bila({}, data)));
  const bln = bulan || data?.bulan || tanggalIni().slice(0, 7);
  return <div className="modul rapat">
    <div className="judul-modul"><div><h1>{nama}</h1>{def.ket && <p className="redup ket-layar">{def.ket}</p>}</div>
      <div className="aksi">{baru.map((x, i) => <button key={x.a} disabled={!data} className={`btn ${i === 0 ? 'utama' : ''}`} onClick={() => pakai(x, {})}>{x.label as string}</button>)}</div></div>
    {def.bulan && <div className="isian bulan"><label htmlFor="bulan">Bulan</label><input id="bulan" type="month" value={bln} max={tanggalIni().slice(0, 7)} onChange={(e) => e.target.value && setBulan(e.target.value)} /></div>}
    <div role="status" className={kabar ? 'kabar' : ''}>{kabar && <><p>{kabar.pesan}</p>{kabar.tautan && <div className="salin"><code>{kabar.tautan}</code><button className="btn kecil" onClick={() => navigator.clipboard.writeText(kabar.tautan!).then(() => setSalin('Tersalin'), () => setSalin('Gagal. Salin manual.'))}>{salin || 'Salin tautan'}</button></div>}</>}</div>
    {galat || !data ? <Status galat={galat} muat={muat} apa={nama} /> : <>
      {def.atas?.(data, muat)}
      {!def.tanpaTabel && <Bagian t={def} d={data} peran={peran} buka={pakai} />}
      {def.lain?.map((t) => <Bagian key={t.judul} t={t} d={data} peran={peran} buka={pakai} />)}</>}
    {buka && data && <DialogAksi x={buka.x} r={buka.r} d={data} tutup={() => setBuka(null)} selesai={selesai} />}
  </div>;
}
