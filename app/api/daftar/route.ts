import { umum } from '@/lib/api';
import { daftar } from '@/lib/akun';
export const POST = umum(async (req) => daftar(await req.json()));
