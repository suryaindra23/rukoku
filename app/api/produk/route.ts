import { privat } from '@/lib/api';
import { daftarProduk, tambahProduk } from '@/lib/erp';
export const GET = privat((s) => daftarProduk(s.businessId), 'gudang');
export const POST = privat(async (s, req) => tambahProduk(s.businessId, await req.json()), 'barang.tambah');
