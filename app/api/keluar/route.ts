import { umum } from '@/lib/api';
import { hapusSesi } from '@/lib/auth';
export const POST = umum(async () => hapusSesi());
