'use client';
import { useState } from 'react';
import type { Produk } from '@/lib/erp';
import { angka, rupiah } from '@/lib/format';
import { desimal, Dialog, Form, Isian, IsianRupiah, kirim, PilihSatu, Status, useData, type PropModul } from './ui';

type Buka = { jenis: 'baru' } | { jenis: 'beli' | 'koreksi' | 'ubah' | 'arsip'; p: Produk } | null;

export default function Gudang({ onUbah, judul: H = 'h1' }: PropModul) {
  const { data, galat, muat } = useData<Produk[]>('/api/produk');
  const [buka, setBuka] = useState<Buka>(null);
  const [akun, setAkun] = useState<'kas' | 'bank'>('kas');
  const [kabar, setKabar] = useState('');
  const tutup = () => setBuka(null);
  async function selesai(pesan: string) { tutup(); setKabar(pesan); await muat(); onUbah?.(); }

  if (!data) return <Status galat={galat} muat={muat} apa="Daftar barang" />;
  const nilai = data.reduce((a, p) => a + p.stok * p.modal, 0);
  return (
    <div className="modul">
      <div className="judul-modul">
        <div><H>Gudang</H>{data.length > 0 && <p className="redup">{data.length} barang, nilai modal {rupiah(nilai)}</p>}</div>
        {data.length > 0 && <button className="btn utama" onClick={() => setBuka({ jenis: 'baru' })}>Tambah barang</button>}
      </div>
      {galat && <Status galat={galat} muat={muat} apa="Daftar barang" />}
      <p className="sukses" role="status" hidden={!kabar}>{kabar}</p>
      {data.length === 0
        ? <div className="kosong"><p>Gudang masih kosong. Masukkan barang yang paling sering dibeli dulu, sisanya bisa menyusul.</p><button className="btn utama" onClick={() => setBuka({ jenis: 'baru' })}>Tambah barang pertama</button></div>
        : <ul className="baris lebar">{data.map((p) => (
            <li key={p.id}>
              <div><b>{p.nama}</b><div className="ket">Jual {rupiah(p.harga)}, modal {rupiah(p.modal)}</div></div>
              <div className="kanan">{angka(p.stok)} {p.satuan}</div>
              <div className="ket">{p.stok === 0 ? <b className="galat">Habis</b> : p.stok <= p.stok_min ? <b className="galat">Menipis, batas {angka(p.stok_min)}</b> : 'Stok cukup'}</div>
              <div className="tombol">
                <button className="btn kecil" aria-label={`Stok masuk ${p.nama}`} onClick={() => setBuka({ jenis: 'beli', p })}>Stok masuk</button>
                <button className="btn kecil" aria-label={`Hitung ulang ${p.nama}`} onClick={() => setBuka({ jenis: 'koreksi', p })}>Hitung ulang</button>
                <button className="btn kecil" aria-label={`Ubah ${p.nama}`} onClick={() => setBuka({ jenis: 'ubah', p })}>Ubah</button>
              </div>
            </li>))}</ul>}

      {buka?.jenis === 'baru' && <Dialog judul="Tambah barang" tutup={tutup}>
        <Form tombol="Simpan barang" tutup={tutup} aksi={async (f) => {
          await kirim('/api/produk', { nama: f.nama, satuan: f.satuan, harga: Number(f.harga), modal: Number(f.modal), stok: desimal(f.stok), stok_min: desimal(f.stok_min) });
          await selesai(`${f.nama} tersimpan.`);
        }}>
          <Isian label="Nama barang" name="nama" required maxLength={80} />
          <div className="dua"><IsianRupiah label="Harga jual" name="harga" /><IsianRupiah label="Harga modal" name="modal" bantuan="Harga beli per satuan" /></div>
          <div className="dua"><Isian label="Stok sekarang" name="stok" inputMode="decimal" required defaultValue="0" /><Isian label="Satuan" name="satuan" required maxLength={12} defaultValue="pcs" bantuan="pcs, kg, botol" /></div>
          <Isian label="Ingatkan saat stok tinggal" name="stok_min" inputMode="decimal" required defaultValue="0" />
        </Form></Dialog>}

      {buka?.jenis === 'beli' && <Dialog judul={`Stok masuk: ${buka.p.nama}`} tutup={tutup}>
        <Form tombol="Catat stok masuk" tutup={tutup} aksi={async (f) => {
          await kirim('/api/stok', { jenis: 'beli', produk: buka.p.id, qty: desimal(f.qty), modal: Number(f.modal), akun });
          await selesai(`Stok ${buka.p.nama} bertambah ${f.qty} ${buka.p.satuan}.`);
        }}>
          <Isian label={`Jumlah masuk (${buka.p.satuan})`} name="qty" inputMode="decimal" required />
          <IsianRupiah label={`Harga beli per ${buka.p.satuan}`} name="modal" awal={Math.round(buka.p.modal)} bantuan="Modal rata-rata dihitung ulang dari harga ini." />
          <PilihSatu label="Dibayar dari" name="akun" opsi={{ kas: 'Uang tunai', bank: 'Rekening' }} nilai={akun} onPilih={setAkun} />
        </Form></Dialog>}

      {buka?.jenis === 'koreksi' && <Dialog judul={`Hitung ulang: ${buka.p.nama}`} tutup={tutup}>
        <Form tombol="Samakan stok" tutup={tutup} aksi={async (f) => {
          await kirim('/api/stok', { jenis: 'koreksi', produk: buka.p.id, stok: desimal(f.stok), catatan: f.catatan });
          await selesai(`Stok ${buka.p.nama} disamakan menjadi ${f.stok} ${buka.p.satuan}.`);
        }}>
          <p>Tercatat {angka(buka.p.stok)} {buka.p.satuan}. Selisihnya masuk ke hitungan laba.</p>
          <Isian label={`Jumlah di rak (${buka.p.satuan})`} name="stok" inputMode="decimal" required />
          <Isian label="Catatan (boleh kosong)" name="catatan" maxLength={200} bantuan="Rusak, hilang, atau salah catat" />
        </Form></Dialog>}

      {buka?.jenis === 'ubah' && <Dialog judul={`Ubah: ${buka.p.nama}`} tutup={tutup}>
        <Form tombol="Simpan perubahan" tutup={tutup} aksi={async (f) => {
          await kirim(`/api/produk/${buka.p.id}`, { nama: f.nama, satuan: f.satuan, harga: Number(f.harga), stok_min: desimal(f.stok_min) }, 'PATCH');
          await selesai(`${f.nama} diperbarui.`);
        }}>
          <Isian label="Nama barang" name="nama" required maxLength={80} defaultValue={buka.p.nama} />
          <div className="dua"><IsianRupiah label="Harga jual" name="harga" awal={buka.p.harga} /><Isian label="Satuan" name="satuan" required maxLength={12} defaultValue={buka.p.satuan} /></div>
          <Isian label="Ingatkan saat stok tinggal" name="stok_min" inputMode="decimal" required defaultValue={String(buka.p.stok_min).replace('.', ',')} />
          <button type="button" className="btn bahaya" onClick={() => setBuka({ jenis: 'arsip', p: buka.p })}>Berhenti jual barang ini</button>
        </Form></Dialog>}

      {buka?.jenis === 'arsip' && <Dialog judul={`Berhenti jual ${buka.p.nama}?`} tutup={tutup}>
        <Form tombol="Berhenti jual" bahaya tutup={tutup} aksi={async () => { await kirim(`/api/produk/${buka.p.id}`, { arsip: true }, 'PATCH'); await selesai(`${buka.p.nama} tidak lagi muncul di kasir.`); }}>
          <p>Barang hilang dari kasir dan gudang. Nota lama tetap tersimpan. Versi ini belum punya tombol untuk mengembalikannya.</p>
        </Form></Dialog>}
    </div>
  );
}
