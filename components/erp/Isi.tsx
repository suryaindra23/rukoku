'use client';
import { useId, useState, type ReactNode } from 'react';
import { rupiah } from '@/lib/format';
import { AKSI } from '@/lib/modul';
import { desimal, Dialog, Form, Isian, IsianRupiah, kirim } from '../ui';

// Bentuk baris berbeda di tiap layar dan sudah dibentuk server.
export type R = Record<string, any>;
export type Opsi = [string, string][];
type Awal = unknown | ((r: R, d: R) => unknown);
export type Bidang = {
  n: string; l: string; bantuan?: string; opsional?: boolean; awal?: Awal;
  /** barang: pilih barang dan jumlah. lanjut: jumlah per baris dokumen induk. banyak: centang beberapa. */
  t?: 'teks' | 'panjang' | 'angka' | 'rupiah' | 'tanggal' | 'bulan' | 'pilih' | 'cek' | 'barang' | 'lanjut' | 'banyak';
  opsi?: Opsi | string | ((r: R, d: R) => Opsi);
  sisa?: (b: R, r: R) => number; harga?: (b: R, r: R, d: R) => number | undefined;
};
export type Tindakan = {
  a: string; label: string | ((r: R) => string); judul?: string; isi?: Bidang[]; ket?: ReactNode | ((r: R, d: R) => ReactNode);
  bila?: (r: R, d: R) => boolean; bahaya?: boolean; utama?: boolean; siap?: (v: R, r: R, d: R) => R;
};
export type Hasil = { pesan?: string; nomor?: string | number; tautan?: string };
export const DOMPET: Opsi = [['kas', 'Uang tunai'], ['bank', 'Rekening']];

const nilai = (a: Awal, r: R, d: R) => (typeof a === 'function' ? a(r, d) : a);
export const daftarOpsi = (o: Bidang['opsi'], r: R, d: R): Opsi => !o ? [] : Array.isArray(o) ? o : typeof o === 'function' ? o(r, d) : ((d.opsi?.[o] ?? []) as R[]).map((x) => [x.id, x.nama]);

function Pilih({ b, opsi, awal }: { b: Bidang; opsi: Opsi; awal: string }) {
  const id = useId();
  return <div className="isian"><label htmlFor={id}>{b.l}{b.opsional && ' (boleh kosong)'}</label>
    <select id={id} name={b.n} defaultValue={awal} required={!b.opsional}><option value="">{opsi.length ? (b.opsional ? 'Tidak ada' : 'Pilih') : 'Belum ada data'}</option>{opsi.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    {b.bantuan && <small>{b.bantuan}</small>}</div>;
}
type Isi1 = { k: number; produk: string; qty: string };
function Barang({ b, opsi, awal }: { b: Bidang; opsi: R[]; awal: { produk: string; qty: number }[] }) {
  const [urut, setUrut] = useState(awal.length || 1);
  const [baris, setBaris] = useState<Isi1[]>(awal.length ? awal.map((x, k) => ({ k, produk: x.produk, qty: String(x.qty).replace('.', ',') })) : [{ k: 0, produk: '', qty: '1' }]);
  const ganti = (k: number, x: Partial<Isi1>) => setBaris((s) => s.map((y) => (y.k === k ? { ...y, ...x } : y)));
  return <fieldset className="petak"><legend>{b.l}</legend>
    {baris.map((x, i) => <div className="petak-baris" key={x.k}>
      <select aria-label={`Barang ${i + 1}`} value={x.produk} required onChange={(e) => ganti(x.k, { produk: e.target.value })}><option value="">Pilih barang</option>{opsi.map((o) => <option key={o.id} value={o.id}>{o.nama}</option>)}</select>
      <span className="ber-satuan"><input aria-label={`Jumlah barang ${i + 1}`} inputMode="decimal" value={x.qty} required onChange={(e) => ganti(x.k, { qty: e.target.value })} /><small>{opsi.find((o) => o.id === x.produk)?.satuan}</small></span>
      <button type="button" className="btn kecil" disabled={baris.length === 1} aria-label={`Hapus barang ${i + 1}`} onClick={() => setBaris((s) => s.filter((y) => y.k !== x.k))}>Hapus</button></div>)}
    <button type="button" className="btn kecil" onClick={() => { setBaris((s) => [...s, { k: urut, produk: '', qty: '1' }]); setUrut(urut + 1); }}>Tambah baris</button>
    {b.bantuan && <small className="redup">{b.bantuan}</small>}
    <input type="hidden" name={b.n} value={JSON.stringify(baris.map((x) => ({ produk: x.produk, qty: desimal(x.qty) })))} /></fieldset>;
}
function Lanjut({ b, r, d }: { b: Bidang; r: R; d: R }) {
  const [isi, setIsi] = useState(() => (r.baris as R[]).map((x) => ({ id: x.id, nama: x.nama, satuan: x.satuan, sisa: Number(b.sisa!(x, r).toFixed(3)), harga: b.harga?.(x, r, d) })).filter((x) => x.sisa > 0).map((x) => ({ ...x, qty: String(x.sisa).replace('.', ',') })));
  const ganti = (id: number, x: { qty?: string; harga?: number }) => setIsi((s) => s.map((y) => (y.id === id ? { ...y, ...x } : y)));
  const total = isi.reduce((a, x) => a + (desimal(x.qty) || 0) * (x.harga ?? 0), 0);
  if (!isi.length) return <p className="kosong">Tidak ada sisa barang untuk tahap ini.</p>;
  return <fieldset className="petak"><legend>{b.l}</legend>
    {isi.map((x) => <div className="petak-baris lanjut" key={x.id}><div><b>{x.nama}</b><div className="ket">Sisa {String(x.sisa).replace('.', ',')} {x.satuan}</div></div>
      <Isian label="Jumlah" inputMode="decimal" value={x.qty} onChange={(e) => ganti(x.id, { qty: e.target.value })} />
      {b.harga && <Isian label="Harga (Rp)" inputMode="numeric" value={x.harga?.toLocaleString('id-ID') ?? ''} onChange={(e) => { const s = e.target.value.replace(/\D/g, '').slice(0, 11); ganti(x.id, { harga: s ? Number(s) : undefined }); }} />}</div>)}
    {b.harga && <p><b>Total {rupiah(total)}</b></p>}
    {b.bantuan && <small className="redup">{b.bantuan}</small>}
    <input type="hidden" name={b.n} value={JSON.stringify(isi.map((x) => ({ baris: x.id, qty: x.qty.trim() === '' ? 0 : desimal(x.qty), ...(b.harga ? { harga: x.harga } : {}) })))} /></fieldset>;
}
function Banyak({ b, opsi }: { b: Bidang; opsi: Opsi }) {
  const [pilih, setPilih] = useState<string[]>([]);
  return <fieldset className="petak"><legend>{b.l}</legend>
    {opsi.length === 0 && <p className="redup">Belum ada yang bisa dipilih.</p>}
    {opsi.map(([v, n]) => <label className="centang" key={v}><input type="checkbox" checked={pilih.includes(v)} onChange={(e) => setPilih((s) => (e.target.checked ? [...s, v] : s.filter((x) => x !== v)))} />{n}</label>)}
    <input type="hidden" name={b.n} value={JSON.stringify(pilih)} /></fieldset>;
}

export function Bidang1({ b, r, d }: { b: Bidang; r: R; d: R }) {
  const id = useId(), a = b.awal !== undefined ? nilai(b.awal, r, d) : r[b.n], label = b.l + (b.opsional ? ' (boleh kosong)' : ''), teks = a === undefined || a === null ? '' : String(a);
  if (b.t === 'pilih') return <Pilih b={b} opsi={daftarOpsi(b.opsi, r, d)} awal={teks} />;
  if (b.t === 'barang') return <Barang b={b} opsi={d.opsi?.barang ?? d.rows ?? []} awal={(a as { produk: string; qty: number }[]) ?? []} />;
  if (b.t === 'lanjut') return <Lanjut b={b} r={r} d={d} />;
  if (b.t === 'banyak') return <Banyak b={b} opsi={daftarOpsi(b.opsi, r, d)} />;
  if (b.t === 'cek') return <label className="centang"><input type="checkbox" name={b.n} defaultChecked={!!a} /><span>{b.l}{b.bantuan && <small className="redup">{b.bantuan}</small>}</span></label>;
  if (b.t === 'rupiah') return <IsianRupiah label={label} name={b.n} awal={a as number | undefined} wajib={!b.opsional} bantuan={b.bantuan} />;
  if (b.t === 'panjang') return <div className="isian"><label htmlFor={id}>{label}</label><textarea id={id} name={b.n} rows={5} required={!b.opsional} defaultValue={teks} />{b.bantuan && <small>{b.bantuan}</small>}</div>;
  return <Isian label={label} name={b.n} type={b.t === 'tanggal' ? 'date' : b.t === 'bulan' ? 'month' : 'text'} inputMode={b.t === 'angka' ? 'decimal' : undefined} required={!b.opsional} defaultValue={b.t === 'angka' ? teks.replace('.', ',') : teks} bantuan={b.bantuan} />;
}
export function kumpul(isi: Bidang[], f: Record<string, string>): R {
  const h: R = {};
  for (const b of isi) {
    const v = f[b.n];
    if (b.t === 'cek') h[b.n] = v === 'on';
    else if (v === undefined || (v.trim() === '' && b.opsional && (b.t && b.t !== 'teks' && b.t !== 'panjang'))) continue;
    else if (b.t === 'rupiah') h[b.n] = Number(v);
    else if (b.t === 'angka') h[b.n] = desimal(v);
    else if (b.t === 'barang' || b.t === 'lanjut' || b.t === 'banyak') h[b.n] = JSON.parse(v);
    else h[b.n] = v;
  }
  return h;
}

export function DialogAksi({ x, r, d, tutup, selesai }: { x: Tindakan; r: R; d: R; tutup: () => void; selesai: (h: Hasil, nama: string) => Promise<void> }) {
  const label = typeof x.label === 'function' ? x.label(r) : x.label, ket = typeof x.ket === 'function' ? x.ket(r, d) : x.ket;
  return <Dialog judul={x.judul ?? label} tutup={tutup}><Form tombol={label} bahaya={x.bahaya} tutup={tutup} aksi={async (f) => {
    const v = kumpul(x.isi ?? [], f), isi = x.siap ? x.siap(v, r, d) : r.id ? { id: r.id, ...v } : v;
    await selesai(await kirim<Hasil>(`/api/erp/${x.a}`, isi), AKSI[x.a][0]);
  }}>{ket && <div className="redup">{ket}</div>}{x.isi?.map((b) => <Bidang1 key={b.n} b={b} r={r} d={d} />)}</Form></Dialog>;
}
