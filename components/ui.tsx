'use client';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';

export async function kirim<T = { xp?: number }>(url: string, body: unknown = {}, method = 'POST'): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Tidak tersambung ke server. Periksa internet, lalu coba lagi.');
  }
  return baca<T>(r);
}

async function baca<T>(r: Response): Promise<T> {
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && !/^\/(masuk|daftar)/.test(location.pathname)) location.href = '/masuk';
  if (!r.ok) throw new Error(d.pesan ?? 'Server gagal memproses. Coba lagi.');
  return d;
}

export function useData<T>(url: string) {
  const [data, setData] = useState<T>();
  const [galat, setGalat] = useState('');
  const muat = useCallback(async () => {
    try {
      setGalat('');
      setData(await baca<T>(await fetch(url, { cache: 'no-store' })));
    } catch (e) {
      setGalat(e instanceof TypeError ? 'Tidak tersambung ke server.' : (e as Error).message);
    }
  }, [url]);
  useEffect(() => { void muat(); }, [muat]);
  return { data, galat, muat };
}

export function Status({ galat, muat, apa }: { galat: string; muat: () => void; apa: string }) {
  return galat
    ? <div className="gagal" role="alert"><p className="galat">{apa} gagal dimuat. {galat}</p><button className="btn" onClick={muat}>Muat ulang</button></div>
    : <p className="memuat" role="status">Memuat {apa.toLowerCase()}...</p>;
}

type IsianProps = { label: string; bantuan?: string } & React.InputHTMLAttributes<HTMLInputElement>;
export function Isian({ label, bantuan, ...p }: IsianProps) {
  const id = useId();
  return (
    <div className="isian">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={bantuan ? id + 'b' : undefined} {...p} />
      {bantuan && <small id={id + 'b'}>{bantuan}</small>}
    </div>
  );
}

/** Isian rupiah: menampilkan titik ribuan, mengirim angka lewat input tersembunyi. */
export function IsianRupiah({ label, name, awal, bantuan, wajib = true, onUbah }: { label: string; name: string; awal?: number; bantuan?: string; wajib?: boolean; onUbah?: (n: number | undefined) => void }) {
  const [n, setN] = useState(awal);
  return (
    <>
      <Isian label={`${label} (Rp)`} bantuan={bantuan} inputMode="numeric" autoComplete="off" required={wajib} value={n?.toLocaleString('id-ID') ?? ''}
        onChange={(e) => { const s = e.target.value.replace(/\D/g, '').slice(0, 11); const v = s ? Number(s) : undefined; setN(v); onUbah?.(v); }} />
      <input type="hidden" name={name} value={n ?? ''} />
    </>
  );
}

export function PilihSatu<T extends string>({ label, name, opsi, nilai, onPilih }: { label: string; name: string; opsi: Record<T, string>; nilai: T; onPilih: (v: T) => void }) {
  return (
    <fieldset className="pilih">
      <legend>{label}</legend>
      {(Object.keys(opsi) as T[]).map((k) => (
        <label key={k}><input type="radio" name={name} value={k} checked={nilai === k} onChange={() => onPilih(k)} /><span>{opsi[k]}</span></label>
      ))}
    </fieldset>
  );
}

export function Dialog({ judul, tutup, children }: { judul: string; tutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); tutup(); }} onKeyDown={(e) => e.stopPropagation()}>
      <h2 id={id}>{judul}</h2>{children}
    </dialog>
  );
}

export function Form({ aksi, tombol, tutup, children, bahaya }: { aksi: (f: Record<string, string>) => Promise<void>; tombol: string; tutup?: () => void; children: ReactNode; bahaya?: boolean }) {
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sibuk) return;
    setSibuk(true); setGalat('');
    try { await aksi(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>); }
    catch (x) { setGalat((x as Error).message); }
    finally { setSibuk(false); }
  }
  return (
    <form className="form" onSubmit={submit} onChange={() => galat && setGalat('')}>
      {children}
      {galat && <p className="galat" role="alert">{galat}</p>}
      <div className="aksi">
        {tutup && <button type="button" className="btn" onClick={tutup}>Kembali</button>}
        <button className={`btn ${bahaya ? 'bahaya' : 'utama'}`} disabled={sibuk}>{sibuk ? 'Menyimpan...' : tombol}</button>
      </div>
    </form>
  );
}

/** Angka desimal, menerima koma. */
export const desimal = (s: string) => Number(s.trim().replace(',', '.') || NaN);
export type PropModul = { onUbah?: () => void; judul?: 'h1' | 'h2' };
