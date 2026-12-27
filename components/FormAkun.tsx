'use client';
import { Form, Isian, kirim } from './ui';

const TOMBOL = { masuk: 'Masuk', daftar: 'Buka toko', anggota: 'Buat akun dan gabung', gabung: 'Gabung' };
export default function FormAkun({ jenis, token }: { jenis: keyof typeof TOMBOL; token?: string }) {
  const baru = jenis === 'daftar' || jenis === 'anggota';
  return (
    <Form tombol={TOMBOL[jenis]} aksi={async (f) => { await kirim(token ? `/api/undangan/${token}` : `/api/${jenis}`, f); location.href = token ? '/app' : '/kota'; }}>
      {baru && <Isian label="Nama Anda" name="nama" autoComplete="name" required maxLength={60} />}
      {jenis === 'daftar' && <Isian label="Nama usaha" name="usaha" autoComplete="organization" required maxLength={40} bantuan="Tertulis di papan toko Anda di kota." />}
      {jenis !== 'gabung' && <><Isian label="Email" name="email" type="email" autoComplete="email" required />
        <Isian label="Kata sandi" name="sandi" type="password" autoComplete={baru ? 'new-password' : 'current-password'} minLength={baru ? 8 : undefined} required bantuan={baru ? 'Minimal 8 karakter. Belum ada fitur lupa sandi, jadi simpan baik-baik.' : undefined} /></>}
    </Form>
  );
}
