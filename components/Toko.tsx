'use client';
import { useState } from 'react';
import { METODE, type Metode } from '@/lib/aturan';
import type { Produk } from '@/lib/erp';
import { angka, rupiah, waktu } from '@/lib/format';
import { desimal, Dialog, Form, Isian, IsianRupiah, kirim, PilihSatu, Status, useData, type PropModul } from './ui';

type Nota = { id: string; nomor: number; pelanggan: string | null; metode: Metode; total: number; dibayar: number; batal_at: string | null; created_at: string; isi: string };

export default function Toko({ onUbah, judul: H = 'h1', keGudang }: PropModul & { keGudang?: React.ReactNode }) {
  const { data, galat, muat } = useData<Produk[]>('/api/produk');
  const nota = useData<Nota[]>('/api/penjualan');
  const [cari, setCari] = useState('');
  const [isi, setIsi] = useState<Record<string, string>>({});
  const [kunci, setKunci] = useState(() => crypto.randomUUID());
  const [metode, setMetode] = useState<Metode>('tunai');
  const [terima, setTerima] = useState<number>();
  const [versi, setVersi] = useState(0);
  const [kabar, setKabar] = useState('');
  const [batal, setBatal] = useState<Nota | null>(null);

  if (!data) return <Status galat={galat} muat={muat} apa="Kasir" />;
  const baris = data.filter((p) => p.id in isi).map((p) => ({ p, qty: desimal(isi[p.id]) }));
  const sah = baris.length > 0 && baris.every((b) => b.qty > 0 && b.qty <= b.p.bebas);
  const total = baris.reduce((a, b) => a + (b.qty > 0 ? Math.round(b.p.harga * b.qty) : 0), 0);
  const tampil = data.filter((p) => p.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  const atur = (id: string, v: string | null) => {
    setKabar('');
    setIsi((x) => { const y = { ...x }; if (v === null) delete y[id]; else y[id] = v; return y; });
  };
  const geser = (p: Produk, d: number) => {
    const n = Number(((desimal(isi[p.id] ?? '0') || 0) + d).toFixed(3));
    atur(p.id, n <= 0 ? null : String(Math.min(n, p.bebas)).replace('.', ','));
  };

  return (
    <div className="modul">
      <div className="judul-modul"><H>Toko</H></div>
      {galat && <Status galat={galat} muat={muat} apa="Kasir" />}
      {data.length === 0
        ? <div className="kosong"><p>Belum ada barang untuk dijual. Isi gudang dulu, barangnya langsung muncul di sini.</p>{keGudang}</div>
        : <div className="kasir">
            <section aria-label="Pilih barang">
              <Isian label="Cari barang" type="search" value={cari} onChange={(e) => setCari(e.target.value)} />
              {tampil.length === 0 ? <p className="kosong" style={{ marginTop: 12 }}>Tidak ada barang bernama &quot;{cari}&quot;.</p>
                : <ul className="etalase">{tampil.map((p) => (
                    <li key={p.id}><button disabled={p.bebas <= 0 || desimal(isi[p.id] ?? '0') >= p.bebas} onClick={() => geser(p, Math.min(1, p.bebas))}>
                      <b>{p.nama}</b><small><span>{rupiah(p.harga)}</span><span className={p.stok <= p.stok_min ? 'galat' : 'redup'}>{p.bebas <= 0 ? (p.stok > 0 ? 'Dipesan orang' : 'Habis') : `Sisa ${angka(p.bebas)}`}</span></small>
                    </button></li>))}</ul>}
            </section>
            <section className="nota" id="nota" aria-labelledby="jn">
              <h3 id="jn" className="sub" style={{ margin: 0 }}>Nota baru</h3>
              <p className="sukses" role="status" hidden={!kabar}>{kabar}</p>
              {baris.length === 0 ? <p className="redup">Tekan barang untuk memasukkannya ke nota.</p>
                : <ul>{baris.map(({ p, qty }) => (
                    <li key={p.id}>
                      <div><b>{p.nama}</b><div className="redup">{rupiah(p.harga)} per {p.satuan}</div>
                        {!(qty > 0) ? <div className="galat">Isi jumlahnya.</div> : qty > p.bebas && <div className="galat">Yang bisa dijual {angka(p.bebas)}.</div>}</div>
                      <div className="takar">
                        <button aria-label={`Kurangi ${p.nama}`} onClick={() => geser(p, -1)}>-</button>
                        <input aria-label={`Jumlah ${p.nama}`} inputMode="decimal" value={isi[p.id]} onChange={(e) => atur(p.id, e.target.value.replace(/[^\d.,]/g, ''))} />
                        <button aria-label={`Tambah ${p.nama}`} onClick={() => geser(p, 1)}>+</button>
                      </div>
                    </li>))}</ul>}
              <div className="total"><span>Total</span><strong>{rupiah(total)}</strong></div>
              <Form key={versi} tombol={metode === 'utang' ? 'Simpan sebagai utang' : 'Terima pembayaran'} aksi={async (f) => {
                if (!sah) throw new Error(baris.length ? 'Periksa jumlah barang di nota.' : 'Pilih barang dulu.');
                if (metode === 'tunai' && terima !== undefined && terima < total) throw new Error(`Uang diterima kurang ${rupiah(total - terima)}.`);
                const r = await kirim<{ nomor: number; xp: number }>('/api/penjualan', { kunci, metode, pelanggan: f.pelanggan, total, isi: baris.map((b) => ({ produk: b.p.id, qty: b.qty })) });
                const kembali = metode === 'tunai' && terima ? ` Kembalian ${rupiah(terima - total)}.` : '';
                setKabar(`Nota ${r.nomor} tersimpan.${kembali}${r.xp ? ` Toko dapat ${r.xp} XP.` : ''}`);
                setIsi({}); setKunci(crypto.randomUUID()); setTerima(undefined); setMetode('tunai'); setVersi((v) => v + 1);
                await Promise.all([muat(), nota.muat()]); onUbah?.();
              }}>
                <PilihSatu label="Cara bayar" name="metode" opsi={METODE} nilai={metode} onPilih={setMetode} />
                {metode === 'tunai' && <><IsianRupiah label="Uang diterima" name="terima" wajib={false} bantuan="Boleh kosong kalau uangnya pas." onUbah={setTerima} />
                  {terima !== undefined && terima >= total && total > 0 && <p className="total"><span>Kembalian</span><span>{rupiah(terima - total)}</span></p>}</>}
                {metode === 'utang' && <Isian label="Nama pelanggan" name="pelanggan" required maxLength={80} />}
              </Form>
            </section>
            {baris.length > 0 && <a className="btn utama ke-nota" href="#nota" onClick={(e) => { e.preventDefault(); document.getElementById('nota')?.scrollIntoView({ block: 'start' }); }}>Lihat nota, {rupiah(total)}</a>}
          </div>}

      <section>
        <h3 className="sub">Nota terakhir</h3>
        {!nota.data ? <Status galat={nota.galat} muat={nota.muat} apa="Nota" />
          : nota.data.length === 0 ? <p className="kosong">Belum ada nota. Penjualan pertama akan muncul di sini.</p>
          : <ul className="baris lebar">{nota.data.map((n) => (
              <li key={n.id}>
                <div><b className={n.batal_at ? 'batal' : ''}>Nota {n.nomor}</b><div className="ket">{n.isi}</div></div>
                <div className={`kanan ${n.batal_at ? 'batal' : ''}`}>{rupiah(n.total)}</div>
                <div className="ket">{waktu(n.created_at)}, {n.batal_at ? 'dibatalkan' : n.metode === 'utang' ? `utang ${n.pelanggan}${n.dibayar >= n.total ? ', lunas' : ''}` : METODE[n.metode]}</div>
                <div className="tombol">{!n.batal_at && <button className="btn kecil bahaya" aria-label={`Batalkan nota ${n.nomor}`} onClick={() => setBatal(n)}>Batalkan</button>}</div>
              </li>))}</ul>}
      </section>

      {batal && <Dialog judul={`Batalkan nota ${batal.nomor}?`} tutup={() => setBatal(null)}>
        <Form tombol="Batalkan nota" bahaya tutup={() => setBatal(null)} aksi={async () => {
          await kirim(`/api/penjualan/${batal.id}/batal`); setBatal(null); setKabar(`Nota ${batal.nomor} dibatalkan.`);
          await Promise.all([muat(), nota.muat()]); onUbah?.();
        }}><p>Barang kembali ke stok{batal.dibayar > 0 ? ` dan ${rupiah(batal.dibayar)} dicatat keluar dari kas` : ''}. Pembatalan tidak bisa diurungkan.</p></Form></Dialog>}
    </div>
  );
}
