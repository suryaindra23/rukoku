import { AsyncLocalStorage } from 'node:async_hooks';
import type { Peran } from './modul';
/** Siapa yang sedang bertindak. Diisi di lib/api.ts, dipakai jurnal dan jejak audit. */
export type Pelaku = { uid: string | null; nama: string; peran: Peran; aksi: string; data?: unknown; sebelum?: unknown };
export const pelaku = new AsyncLocalStorage<Pelaku>();
