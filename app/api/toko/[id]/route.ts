import { umum } from '@/lib/api';
import { katalog, pesan } from '@/lib/srv/umum';
export const GET = umum((_req, id) => katalog(id));
export const POST = umum(async (req, id) => pesan(id, await req.json(), req.headers.get('x-forwarded-for') ?? ''));
