import postgres from 'postgres'
import { config } from './config.js'
import { fail } from './http.js'

const client = config.DATABASE_URL ? postgres(config.DATABASE_URL, { max: 10, idle_timeout: 30, onnotice: () => {} }) : null

export function db() {
  if (!client) fail(503, 'Database is not configured')
  return client
}

export const hasDb = () => client !== null

export async function migrate() {
  if (!client) {
    console.warn('DATABASE_URL is not set: running without a database (prices only).')
    return
  }
  await client.unsafe(`
    create table if not exists users (
      wallet text primary key,
      created_at timestamptz not null default now(),
      last_seen timestamptz not null default now(),
      wallet_app text,
      is_genesis boolean not null default false,
      genesis_checked_at timestamptz,
      holds_skr boolean not null default false,
      currency text not null default 'NGN',
      tz text,
      push_token text,
      push_enabled boolean not null default true
    );
    create table if not exists goals (
      id uuid primary key default gen_random_uuid(),
      wallet text not null references users(wallet) on delete cascade,
      name text not null,
      price numeric not null,
      currency text not null,
      saved_usdc numeric not null default 0,
      schedule text not null default 'none',
      alert boolean not null default true,
      status text not null default 'active',
      last_alert_at timestamptz,
      created_at timestamptz not null default now()
    );
    create index if not exists goals_wallet on goals(wallet);
    create table if not exists bills (
      id uuid primary key default gen_random_uuid(),
      payer text not null,
      merchant text,
      currency text not null,
      tax numeric not null default 0,
      people int not null default 2,
      created_at timestamptz not null default now()
    );
    create table if not exists bill_lines (
      id uuid primary key default gen_random_uuid(),
      bill_id uuid not null references bills(id) on delete cascade,
      name text not null,
      amount numeric not null,
      position int not null,
      claimed_by text,
      paid_payment_id uuid
    );
    create index if not exists bill_lines_bill on bill_lines(bill_id);
    create table if not exists payments (
      id uuid primary key default gen_random_uuid(),
      wallet text not null,
      kind text not null,
      label text,
      recipient text not null,
      local_amount numeric,
      currency text,
      pay_mint text not null,
      pay_symbol text,
      pay_amount numeric,
      usdc_amount numeric not null,
      fee_usdc numeric not null default 0,
      fee_waived boolean not null default false,
      reference text,
      goal_id uuid,
      bill_id uuid,
      line_ids uuid[],
      route text,
      price_impact numeric,
      message_b64 text,
      last_valid_block_height bigint,
      sponsor_lamports bigint not null default 0,
      status text not null default 'built',
      signature text,
      error text,
      signer text,
      created_at timestamptz not null default now(),
      confirmed_at timestamptz
    );
    create index if not exists payments_created on payments(created_at desc);
    create index if not exists payments_wallet on payments(wallet, created_at desc);
    create table if not exists scans (
      id bigserial primary key,
      wallet text,
      amount numeric not null,
      currency text not null,
      created_at timestamptz not null default now()
    );
    create table if not exists settings (key text primary key, value jsonb not null);
    create table if not exists token_overrides (
      mint text primary key,
      status text not null,
      note text,
      updated_at timestamptz not null default now()
    );
    create table if not exists token_checks (
      mint text primary key,
      symbol text,
      name text,
      price_usd numeric,
      change_24h numeric,
      liquidity_usd numeric,
      top10_pct numeric,
      mint_authority boolean,
      freeze_authority boolean,
      status text not null,
      reasons text[] not null default '{}',
      checked_at timestamptz not null default now()
    );
    create table if not exists api_calls (
      day date not null,
      endpoint text not null,
      calls int not null default 0,
      errors int not null default 0,
      total_ms bigint not null default 0,
      primary key (day, endpoint)
    );
    create table if not exists push_log (
      id bigserial primary key,
      wallet text not null,
      goal_id uuid,
      kind text not null,
      ok boolean not null,
      created_at timestamptz not null default now()
    );
    -- Naira payouts to a shop's bank account, funded by a USDC payment to the settlement wallet.
    -- status: waiting (payment not confirmed yet) -> pending (USDC received, naira owed) -> sent | failed
    create table if not exists payouts (
      id uuid primary key default gen_random_uuid(),
      payment_id uuid not null unique,
      wallet text not null,
      bank_name text not null,
      account_number text not null,
      account_name text,
      amount_ngn numeric not null,
      usdc_amount numeric not null,
      status text not null default 'waiting',
      provider text,
      provider_ref text,
      note text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      sent_at timestamptz
    );
    create index if not exists payouts_status on payouts(status, created_at desc);
  `)
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  if (!client) return fallback
  const rows = await client`select value from settings where key = ${key}`
  return rows.length ? { ...fallback, ...(rows[0].value as T) } : fallback
}

export async function setSetting(key: string, value: unknown) {
  await db()`insert into settings (key, value) values (${key}, ${db().json(value as never)})
    on conflict (key) do update set value = excluded.value`
}
