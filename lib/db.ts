import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite, types, type Transaction } from '@electric-sql/pglite';

const SKEMA = `
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique, nama text not null, sandi text not null,
  created_at timestamptz not null default now()
);
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  nama text not null, koin int not null default 0 check (koin >= 0),
  cat text not null default 'putih', cat_dimiliki text[] not null default '{putih}',
  created_at timestamptz not null default now()
);
create table if not exists memberships (
  user_id uuid not null references users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  peran text not null default 'pemilik', primary key (user_id, business_id)
);
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  nama text not null, satuan text not null default 'pcs',
  harga bigint not null check (harga >= 0),
  modal numeric(16,2) not null default 0 check (modal >= 0),
  stok numeric(14,3) not null default 0 check (stok >= 0),
  stok_min numeric(14,3) not null default 0,
  arsip boolean not null default false, created_at timestamptz not null default now()
);
create index if not exists products_biz on products(business_id);
create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  nomor int not null, kunci uuid not null, pelanggan text, metode text not null,
  total bigint not null, hpp bigint not null, dibayar bigint not null default 0,
  batal_at timestamptz, created_at timestamptz not null default now(),
  unique (business_id, nomor), unique (business_id, kunci)
);
create index if not exists sales_biz on sales(business_id, created_at);
create table if not exists sale_items (
  sale_id uuid not null references sales(id) on delete cascade,
  product_id uuid not null references products(id),
  nama text not null, qty numeric(14,3) not null, harga bigint not null, modal numeric(16,2) not null
);
create index if not exists sale_items_sale on sale_items(sale_id);
create table if not exists stock_moves (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid not null references products(id),
  jenis text not null, qty numeric(14,3) not null, modal numeric(16,2) not null default 0,
  catatan text, sale_id uuid references sales(id), created_at timestamptz not null default now()
);
create index if not exists moves_biz on stock_moves(business_id, created_at);
create table if not exists cash_entries (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  arah text not null check (arah in ('masuk','keluar')), akun text not null check (akun in ('kas','bank')),
  jumlah bigint not null check (jumlah > 0), kategori text not null, catatan text,
  sale_id uuid references sales(id), created_at timestamptz not null default now()
);
create index if not exists cash_biz on cash_entries(business_id, created_at);
create table if not exists game_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  tempat text not null, jenis text not null, xp int not null, created_at timestamptz not null default now()
);
create index if not exists events_biz on game_events(business_id, created_at);
create table if not exists deliveries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  tujuan int not null, mulai timestamptz not null default now(), selesai timestamptz
);

-- ERP. Nilai jurnal bertanda: debit positif, kredit negatif.
alter table businesses add column if not exists setelan jsonb not null default '{}';
alter table businesses add column if not exists slug text unique;
alter table products add column if not exists sku text;
alter table products add column if not exists jenis text not null default 'barang';
alter table products add column if not exists lacak text not null default 'tidak';
alter table products add column if not exists tunggu int not null default 7;
alter table products add column if not exists online boolean not null default false;
alter table sales add column if not exists ppn bigint not null default 0;
create table if not exists accounts (
  business_id uuid not null references businesses(id) on delete cascade,
  kode text not null, nama text not null, primary key (business_id, kode)
);
create table if not exists journals (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  nomor int not null, tanggal date not null, ket text not null, sumber text not null, ref text,
  user_nama text not null, created_at timestamptz not null default now(), unique (business_id, nomor)
);
create index if not exists journals_biz on journals(business_id, tanggal);
create table if not exists journal_lines (
  journal_id bigint not null references journals(id) on delete cascade,
  business_id uuid not null, akun text not null, nilai bigint not null,
  foreign key (business_id, akun) references accounts(business_id, kode)
);
create index if not exists jl_biz on journal_lines(business_id, akun);
create index if not exists jl_j on journal_lines(journal_id);
create table if not exists period_locks (
  business_id uuid not null references businesses(id) on delete cascade,
  bulan text not null, user_nama text not null, created_at timestamptz not null default now(), primary key (business_id, bulan)
);
create table if not exists locations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  nama text not null, jenis text not null default 'gudang', created_at timestamptz not null default now(), unique (business_id, nama)
);
create table if not exists stock_lots (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  product_id uuid not null references products(id), location_id uuid not null references locations(id),
  lot text not null default '', exp date, qty numeric(14,3) not null check (qty >= 0), unique (product_id, location_id, lot)
);
create index if not exists lots_biz on stock_lots(business_id);
create table if not exists records (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  jenis text not null, status text not null default 'aktif', data jsonb not null default '{}',
  user_id uuid, user_nama text not null, created_at timestamptz not null default now()
);
create index if not exists records_biz on records(business_id, jenis);
create unique index if not exists records_token on records((data->>'token')) where data->>'token' is not null;
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  jenis text not null, nomor int not null, status text not null,
  kontak uuid references records(id), kontak_nama text, induk uuid references documents(id),
  tanggal date not null, jatuh date, total bigint not null default 0, dibayar bigint not null default 0,
  data jsonb not null default '{}', user_id uuid, user_nama text not null, created_at timestamptz not null default now(),
  unique (business_id, jenis, nomor), check (dibayar <= total or jenis <> 'INV')
);
create index if not exists documents_biz on documents(business_id, jenis, status);
create table if not exists document_lines (
  id bigint generated always as identity primary key,
  doc_id uuid not null references documents(id) on delete cascade,
  product_id uuid references products(id), nama text not null, satuan text not null default '',
  qty numeric(14,3) not null, harga bigint not null default 0, modal numeric(16,2) not null default 0,
  selesai numeric(14,3) not null default 0, tagih numeric(14,3) not null default 0, retur numeric(14,3) not null default 0,
  asal bigint references document_lines(id)
);
create index if not exists dl_doc on document_lines(doc_id);
create index if not exists dl_produk on document_lines(product_id);
alter table cash_entries add column if not exists doc_id uuid references documents(id);
alter table stock_moves add column if not exists doc_id uuid references documents(id);
create table if not exists bank_lines (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  tanggal date not null, ket text not null, jumlah bigint not null, cash_id bigint unique references cash_entries(id)
);
create table if not exists attendance (
  business_id uuid not null references businesses(id) on delete cascade,
  karyawan uuid not null references records(id), tanggal date not null,
  masuk timestamptz not null default now(), pulang timestamptz, primary key (karyawan, tanggal)
);
create table if not exists invites (
  token_hash text primary key, business_id uuid not null references businesses(id) on delete cascade,
  peran text not null, karyawan uuid references records(id), expires_at timestamptz not null
);
create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id), user_id uuid, nama text not null, peran text not null,
  aksi text not null, data jsonb not null default '{}', created_at timestamptz not null default now()
);
create index if not exists audit_biz on audit_logs(business_id, id desc);
create or replace function audit_tetap() returns trigger language plpgsql as $f$ begin raise exception 'Jejak audit tidak bisa diubah.'; end $f$;
create or replace trigger audit_tetap before update or delete on audit_logs for each row execute function audit_tetap();
`;

export type Tx = Transaction | PGlite;
const g = globalThis as unknown as { __kotaDb?: Promise<PGlite> };

async function buka() {
  const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR ?? '.data/pg');
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir, { parsers: { [types.NUMERIC]: Number, [types.INT8]: Number, [types.DATE]: (s: string) => s } });
  await db.exec(SKEMA);
  await (await import('./siap')).siapkanSemua(db);
  return db;
}

export function db() {
  g.__kotaDb ??= buka().catch((e) => { g.__kotaDb = undefined; throw e; });
  return g.__kotaDb;
}

export async function q<T>(t: Tx, sql: string, params: unknown[] = []) {
  return (await t.query<T>(sql, params)).rows;
}
