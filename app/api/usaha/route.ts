import { pindahUsaha } from '@/lib/akun';
import { privat } from '@/lib/api';
export const POST = privat(async (s, req) => pindahUsaha(s.userId, await req.json()));
