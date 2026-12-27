import { Galat, tolak } from '../api';
import type { Sesi } from '../auth';
import { db } from '../db';
import { ubah, type Aksi, type Baca, type K } from '../inti';
import { AKSI, boleh, bolehLihat } from '../modul';
import { pelaku } from '../pelaku';
import * as beli from './beli';
import { dasbor } from './dasbor';
import * as gudang from './gudang';
import * as jual from './jual';
import * as keuangan from './keuangan';
import * as lain from './lain';
import * as sdm from './sdm';

const SEMUA_AKSI: Aksi = { ...beli.aksi, ...jual.aksi, ...gudang.aksi, ...sdm.aksi, ...keuangan.aksi, ...lain.aksi };
const SEMUA_BACA: Baca = { ...beli.baca, ...jual.baca, ...gudang.baca, ...sdm.baca, ...keuangan.baca, ...lain.baca };

export async function bacaLayar(s: Sesi, layar: string, p: URLSearchParams) {
  const k: K = { t: await db(), biz: s.businessId, uid: s.userId, nama: s.nama, peran: s.peran };
  if (layar === 'dasbor') return dasbor(k);
  if (!Object.hasOwn(SEMUA_BACA, layar)) throw new Galat('Layar tidak ditemukan.', 404);
  if (!bolehLihat(layar, s.peran)) throw tolak(s.peran);
  return SEMUA_BACA[layar](k, p);
}
export async function jalankanAksi(s: Sesi, aksi: string, isi: unknown) {
  if (!Object.hasOwn(SEMUA_AKSI, aksi) || !AKSI[aksi]) throw new Galat('Perintah tidak dikenal.', 404);
  if (!boleh(aksi, s.peran)) throw tolak(s.peran);
  return pelaku.run({ uid: s.userId, nama: s.nama, peran: s.peran, aksi, data: isi }, () => ubah(s.businessId, (t) => SEMUA_AKSI[aksi]({ t, biz: s.businessId, uid: s.userId, nama: s.nama, peran: s.peran }, isi ?? {})));
}
