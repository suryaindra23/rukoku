import { privat } from '@/lib/api';
import { bacaLayar, jalankanAksi } from '@/lib/srv';

// Hak akses diperiksa di dalam, per layar dan per aksi.
export const GET = privat((s, req, id) => bacaLayar(s, id, req.nextUrl.searchParams));
export const POST = privat(async (s, req, id) => jalankanAksi(s, id, await req.json()));
