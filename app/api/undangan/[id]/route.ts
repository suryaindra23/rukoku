import { terimaUndangan } from '@/lib/akun';
import { umum } from '@/lib/api';
export const POST = umum(async (req, id) => terimaUndangan(id, await req.json()));
