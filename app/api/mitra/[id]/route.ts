import { umum } from '@/lib/api';
import { mitra, tagihDariMitra } from '@/lib/srv/umum';
export const GET = umum((_req, id) => mitra(id));
export const POST = umum(async (req, id) => tagihDariMitra(id, await req.json()));
