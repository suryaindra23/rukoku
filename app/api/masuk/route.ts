import { umum } from '@/lib/api';
import { masuk } from '@/lib/akun';
export const POST = umum(async (req) => masuk(await req.json()));
