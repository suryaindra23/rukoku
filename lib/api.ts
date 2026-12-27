import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { sesi, type Sesi } from './auth';
import { boleh, cocokHak, CEPAT, PERAN } from './modul';
import { pelaku } from './pelaku';

export class Galat extends Error {
  constructor(pesan: string, public status = 400) { super(pesan); }
}

function periksaAsal(req: NextRequest) {
  if (req.method === 'GET') return;
  const asal = req.headers.get('origin');
  if (asal && new URL(asal).host !== req.headers.get('host')) throw new Galat('Permintaan ditolak.', 403);
}

async function jalankan(fn: () => Promise<unknown>) {
  try {
    return NextResponse.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof Galat) return NextResponse.json({ pesan: e.message }, { status: e.status });
    if (e instanceof ZodError) return NextResponse.json({ pesan: e.issues[0].message }, { status: 400 });
    if (e instanceof SyntaxError) return NextResponse.json({ pesan: 'Data tidak terbaca.' }, { status: 400 });
    console.error(e);
    return NextResponse.json({ pesan: 'Server gagal memproses. Coba lagi.' }, { status: 500 });
  }
}

type Ctx = { params: Promise<Record<string, string>> };
export const umum = (fn: (req: NextRequest, id: string) => Promise<unknown>) => (req: NextRequest, ctx: Ctx) =>
  jalankan(async () => { periksaAsal(req); return fn(req, (await ctx.params)?.id); });

const tolak = (p: keyof typeof PERAN) => new Galat(`Peran ${PERAN[p]} tidak punya akses ke bagian ini. Minta pemilik usaha mengubahnya.`, 403);

/** aksi: nama di AKSI untuk perubahan, atau nama di CEPAT untuk membaca. Kosong berarti pemeriksaan ada di dalam fn. */
export const privat = (fn: (s: Sesi, req: NextRequest, id: string) => Promise<unknown>, aksi = '') => (req: NextRequest, ctx: Ctx) =>
  jalankan(async () => {
    periksaAsal(req);
    const s = await sesi();
    if (!s) throw new Galat('Sesi habis. Masuk lagi.', 401);
    const id = (await ctx.params)?.id;
    if (aksi && !(req.method === 'GET' ? cocokHak(CEPAT[aksi], s.peran) : boleh(aksi, s.peran))) throw tolak(s.peran);
    if (req.method === 'GET' || !aksi) return fn(s, req, id);
    const isi = await req.clone().json().catch(() => ({}));
    return pelaku.run({ uid: s.userId, nama: s.nama, peran: s.peran, aksi, data: id ? { id, ...isi } : isi }, () => fn(s, req, id));
  });
export { tolak };
