'use client';
import { useState } from 'react';
import { KATEGORI_KELUAR, KATEGORI_MASUK } from '@/lib/aturan';
import { rupiah, waktu } from '@/lib/format';
import { Dialog, Form, Isian, IsianRupiah, kirim, PilihSatu, Status, useData, type PropModul } from './ui';

export type Piutang = { id: string; nomor: number; pelanggan: string; sisa: number; created_at: string };
type Data = {
  saldo: { kas: number; bank: number }; piutang: Piutang[];
  catatan: { id: number; arah: 'masuk' | 'keluar'; akun: 'kas' | 'bank'; jumlah: number; kategori: string; catatan: string | null; created_at: string }[];
  laba: { omzet: number; hpp: number; beban: number; pendapatan: number; selisih: number; bersih: number };
};
const AKUN = { kas: 'Uang tunai', bank: 'Rekening' };

export default function Bank({ onUbah, judul: H = 'h1' }: PropModul) {
  const { data, galat, muat } = useData<Data>('/api/bank');
  const [arah, setArah] = useState<'masuk' | 'keluar' | null>(null);
  const [bayar, setBayar] = useState<Piutang | null>(null);
  const [akun, setAkun] = useState<'kas' | 'bank'>('kas');
  const [kabar, setKabar] = useState('');
  async function selesai(p: string) { setArah(null); setBayar(null); setKabar(p); await muat(); onUbah?.(); }

  if (!data) return <Status galat={galat} muat={muat} apa="Catatan uang" />;
  const { laba } = data;
  return (
    <div className="modul">
      <div className="judul-modul"><H>Bank</H>
        <div className="aksi"><button className="btn" onClick={() => setArah('masuk')}>Catat uang masuk</button><button className="btn utama" onClick={() => setArah('keluar')}>Catat uang keluar</button></div>
      </div>
      {galat && <Status galat={galat} muat={muat} apa="Catatan uang" />}
      <p className="sukses" role="status" hidden={!kabar}>{kabar}</p>
      <section className="papan" aria-label="Saldo">
        <p>Uang usaha sekarang</p><strong>{rupiah(data.saldo.kas + data.saldo.bank)}</strong>
        <p>Tunai {rupiah(data.saldo.kas)}, rekening {rupiah(data.saldo.bank)}</p>
        {data.saldo.kas < 0 && <p><b>Tunai tercatat minus.</b> Biasanya modal awal belum dimasukkan. Catat sebagai uang masuk, kategori Modal.</p>}
      </section>
      <div className="belah">
        <section>
          <h3 className="sub">Keluar masuk uang</h3>
          {data.catatan.length === 0 ? <p className="kosong">Belum ada catatan. Mulai dengan modal awal: uang di laci dan di rekening hari ini.</p>
            : <ul className="baris">{data.catatan.map((c) => (
                <li key={c.id}><div><b>{c.kategori}</b><div className="ket">{[c.catatan, AKUN[c.akun], waktu(c.created_at)].filter(Boolean).join(', ')}</div></div>
                  <div className={`kanan uang-${c.arah}`}>{c.arah === 'masuk' ? '+' : '-'}{rupiah(c.jumlah)}</div></li>))}</ul>}
        </section>
        <div className="modul" style={{ alignContent: 'start' }}>
          <section>
            <h3 className="sub">Laba bulan ini</h3>
            <table className="tabel"><tbody>
              <tr><th scope="row">Penjualan</th><td>{rupiah(laba.omzet)}</td></tr>
              <tr><th scope="row">Modal barang terjual</th><td>{rupiah(-laba.hpp)}</td></tr>
              <tr><th scope="row">Biaya usaha</th><td>{rupiah(-laba.beban)}</td></tr>
              {laba.pendapatan !== 0 && <tr><th scope="row">Pendapatan lain</th><td>{rupiah(laba.pendapatan)}</td></tr>}
              {laba.selisih !== 0 && <tr><th scope="row">Selisih hitung stok</th><td>{rupiah(laba.selisih)}</td></tr>}
              <tr className="jumlah"><th scope="row">{laba.bersih < 0 ? 'Rugi' : 'Laba'}</th><td>{rupiah(laba.bersih)}</td></tr>
            </tbody></table>
            <p className="redup" style={{ marginTop: 8, fontSize: '.9rem' }}>Penjualan utang ikut dihitung. Belanja stok dan ambil pribadi tidak mengurangi laba.</p>
          </section>
          <section>
            <h3 className="sub">Utang pelanggan</h3>
            {data.piutang.length === 0 ? <p className="kosong">Tidak ada pelanggan yang berutang.</p>
              : <ul className="baris">{data.piutang.map((p) => (
                  <li key={p.id}><div><b>{p.pelanggan}</b><div className="ket">Nota {p.nomor}, {waktu(p.created_at)}</div></div><div className="kanan">{rupiah(p.sisa)}</div>
                    <div className="tombol"><button className="btn kecil" aria-label={`Terima bayaran ${p.pelanggan}, nota ${p.nomor}`} onClick={() => setBayar(p)}>Terima bayaran</button></div></li>))}</ul>}
          </section>
        </div>
      </div>

      {arah && <Dialog judul={arah === 'masuk' ? 'Uang masuk' : 'Uang keluar'} tutup={() => setArah(null)}>
        <Form tombol="Simpan catatan" tutup={() => setArah(null)} aksi={async (f) => {
          await kirim('/api/bank', { arah, akun, jumlah: Number(f.jumlah), kategori: f.kategori, catatan: f.catatan });
          await selesai(`${f.kategori} ${rupiah(Number(f.jumlah))} tercatat.`);
        }}>
          <IsianRupiah label="Jumlah" name="jumlah" />
          <div className="isian"><label htmlFor="kat">Kategori</label><select id="kat" name="kategori">{(arah === 'masuk' ? KATEGORI_MASUK : KATEGORI_KELUAR).map((k) => <option key={k}>{k}</option>)}</select>
            <small>{arah === 'keluar' ? 'Belanja stok dicatat dari Gudang, bukan di sini.' : 'Penjualan dan pelunasan utang tercatat otomatis.'}</small></div>
          <PilihSatu label={arah === 'masuk' ? 'Masuk ke' : 'Diambil dari'} name="akun" opsi={AKUN} nilai={akun} onPilih={setAkun} />
          <Isian label="Catatan (boleh kosong)" name="catatan" maxLength={200} />
        </Form></Dialog>}
      {bayar && <Dialog judul={`Bayaran dari ${bayar.pelanggan}`} tutup={() => setBayar(null)}>
        <Form tombol="Terima bayaran" tutup={() => setBayar(null)} aksi={async (f) => { await kirim('/api/piutang', { nota: bayar.id, jumlah: Number(f.jumlah), akun }); await selesai(`Bayaran ${rupiah(Number(f.jumlah))} dari ${bayar.pelanggan} tercatat.`); }}>
          <IsianRupiah label="Jumlah dibayar" name="jumlah" awal={bayar.sisa} bantuan={`Sisa utang ${rupiah(bayar.sisa)}. Boleh dicicil.`} />
          <PilihSatu label="Masuk ke" name="akun" opsi={AKUN} nilai={akun} onPilih={setAkun} />
        </Form></Dialog>}
    </div>
  );
}
