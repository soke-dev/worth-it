import { Hono } from 'hono'
import { z } from 'zod'
import { LAMPORTS_PER_SOL } from '@solana/web3.js'
import { adminLogin, requireAdmin } from '../auth.js'
import { cacheStats } from '../cache.js'
import { config } from '../config.js'
import { db, getSetting, setSetting } from '../db.js'
import { fail } from '../http.js'
import { checkGoals, DEFAULT_ALERTS, sendPush, startGoalWorker, type AlertSettings } from '../notify.js'
import { connection } from '../solana.js'
import { sponsorAddress } from '../sponsor.js'
import { currentRpm, peakRpm } from '../stats.js'
import { checkToken, DEFAULT_RULES, knownTokens, type Rules } from '../tokens.js'

export const admin = new Hono()

admin.post('/login', async (c) => {
  const { password } = z.object({ password: z.string() }).parse(await c.req.json().catch(() => ({})))
  return c.json({ token: await adminLogin(password) })
})

admin.use('/*', requireAdmin)

const days = (q: string | undefined) => Math.min(90, Math.max(1, Number(q) || 7))

admin.get('/overview', async (c) => {
  const d = days(c.req.query('days'))
  const sql = db()
  const [[scans], [prevScans], [paid], [wallets], [calls], perDay, fx, endpoints, [sponsorSpend], [genesis]] = await Promise.all([
    sql`select count(*)::int as n from scans where created_at > now() - make_interval(days => ${d})`,
    sql`select count(*)::int as n from scans where created_at between now() - make_interval(days => ${2 * d}) and now() - make_interval(days => ${d})`,
    sql`select coalesce(sum(usdc_amount) filter (where kind in ('pay','split')), 0)::float as usdc,
          count(*) filter (where kind = 'pay')::int as payments, count(*) filter (where kind = 'split')::int as splits,
          coalesce(sum(fee_usdc), 0)::float as fees
        from payments where status = 'confirmed' and created_at > now() - make_interval(days => ${d})`,
    sql`select count(*)::int as n from users where created_at > now() - make_interval(days => ${d})`,
    sql`select coalesce(sum(calls), 0)::int as n from api_calls where day >= date_trunc('month', now())`,
    sql`select to_char(day, 'Dy DD') as label, coalesce(sum(p.usdc_amount), 0)::float as usdc
        from generate_series(current_date - (${d}::int - 1), current_date, interval '1 day') as day
        left join payments p on p.created_at::date = day::date and p.status = 'confirmed' and p.kind in ('pay','split')
        group by day order by day`,
    sql`select currency, count(*)::int as n from scans where created_at > now() - make_interval(days => ${d}) group by currency order by n desc limit 6`,
    sql`select endpoint, sum(calls)::int as calls, sum(errors)::int as errors,
          case when sum(calls) > 0 then (sum(total_ms) / sum(calls))::int else 0 end as avg_ms
        from api_calls where day > current_date - ${d}::int group by endpoint order by calls desc`,
    sql`select coalesce(sum(sponsor_lamports), 0)::bigint as lamports from payments where status in ('sent','confirmed') and created_at > now() - interval '1 day'`,
    sql`select count(*) filter (where is_genesis)::int as genesis, count(*)::int as total from users`,
  ])
  const sponsor = sponsorAddress()
  const sponsorBalance = sponsor ? await connection.getBalance(new (await import('@solana/web3.js')).PublicKey(sponsor)).catch(() => null) : null
  const totalCache = cacheStats.hits + cacheStats.misses
  return c.json({
    days: d,
    scans: scans.n,
    scansChange: prevScans.n ? (scans.n - prevScans.n) / prevScans.n : null,
    paidUsdc: paid.usdc,
    payments: paid.payments,
    splits: paid.splits,
    feesUsdc: paid.fees,
    newWallets: wallets.n,
    genesisHolders: genesis.genesis,
    totalWallets: genesis.total,
    cgCallsThisMonth: calls.n,
    cgPlan: config.COINGECKO_PLAN,
    cgKeySet: !!config.COINGECKO_API_KEY,
    perDay,
    currencies: fx,
    endpoints,
    cacheHitRate: totalCache ? cacheStats.hits / totalCache : null,
    rpmNow: currentRpm(),
    rpmPeak: peakRpm,
    sponsor: {
      address: sponsor,
      balanceSol: sponsorBalance == null ? null : sponsorBalance / LAMPORTS_PER_SOL,
      spent24hSol: Number(sponsorSpend.lamports) / LAMPORTS_PER_SOL,
      dailyCapSol: config.SPONSOR_DAILY_LAMPORTS_CAP / LAMPORTS_PER_SOL,
      perWalletDailyTx: config.SPONSOR_DAILY_TX_PER_WALLET,
    },
  })
})

admin.get('/tokens', async (c) => {
  const [rules, rows, overrides, known] = await Promise.all([
    getSetting<Rules>('token_rules', DEFAULT_RULES),
    db()`select * from token_checks order by (status = 'offered') desc, liquidity_usd desc nulls last limit 300`,
    db()`select * from token_overrides`,
    knownTokens(),
  ])
  const ov = new Map(overrides.map((o) => [o.mint, o]))
  return c.json({
    rules,
    tokens: rows.map((r) => ({
      mint: r.mint,
      symbol: r.symbol,
      name: r.name,
      priceUsd: r.price_usd == null ? null : Number(r.price_usd),
      liquidityUsd: r.liquidity_usd == null ? null : Number(r.liquidity_usd),
      top10Pct: r.top10_pct == null ? null : Number(r.top10_pct),
      mintAuthority: r.mint_authority,
      freezeAuthority: r.freeze_authority,
      status: r.status,
      reasons: r.reasons,
      override: ov.get(r.mint)?.status ?? null,
      pinned: known.some((k) => k.mint === r.mint && k.pinned),
      checkedAt: r.checked_at,
    })),
  })
})

admin.put('/tokens/rules', async (c) => {
  const rules = z
    .object({
      minLiquidityUsd: z.number().min(0),
      maxTop10Pct: z.number().min(0).max(100),
      hideMintAuthority: z.boolean(),
      hideFreezeAuthority: z.boolean(),
      requirePrice: z.boolean(),
    })
    .parse(await c.req.json())
  await setSetting('token_rules', rules)
  return c.json({ ok: true, note: 'New rules apply as cached checks expire (up to 10 minutes).' })
})

admin.put('/tokens/:mint/override', async (c) => {
  const { status, note } = z.object({ status: z.enum(['allow', 'hide', 'review', 'none']), note: z.string().max(200).optional() }).parse(await c.req.json())
  const mint = c.req.param('mint')
  if (status === 'none') await db()`delete from token_overrides where mint = ${mint}`
  else
    await db()`insert into token_overrides (mint, status, note) values (${mint}, ${status}, ${note ?? null})
      on conflict (mint) do update set status = excluded.status, note = excluded.note, updated_at = now()`
  return c.json({ ok: true })
})

admin.post('/tokens/check', async (c) => {
  const { mint } = z.object({ mint: z.string().min(32).max(44) }).parse(await c.req.json())
  return c.json(await checkToken(mint))
})

admin.get('/payments', async (c) => {
  const status = c.req.query('status')
  const rows = await db()`select p.*, u.is_genesis from payments p left join users u on u.wallet = p.wallet
    where p.status <> 'built' ${status ? db()`and p.status = ${status}` : db()``}
    order by p.created_at desc limit 200`
  return c.json(rows)
})

// Naira payouts: USDC reached the settlement wallet; the shop's bank is owed naira.
admin.get('/payouts', async (c) => {
  const rows = await db()`select o.*, p.signature, p.pay_symbol, p.pay_amount, p.status as payment_status
    from payouts o join payments p on p.id = o.payment_id
    where o.status <> 'waiting' or o.created_at > now() - interval '1 day'
    order by (o.status = 'pending') desc, o.created_at desc limit 200`
  return c.json({ settlementWallet: config.SETTLEMENT_WALLET ?? null, maxNgn: config.PAYOUT_MAX_NGN, rows })
})

admin.post('/payouts/:id', async (c) => {
  const input = z
    .object({ status: z.enum(['sent', 'failed', 'pending']), providerRef: z.string().trim().max(120).optional(), note: z.string().trim().max(300).optional() })
    .parse(await c.req.json().catch(() => ({})))
  const [row] = await db()`select status from payouts where id = ${c.req.param('id')}`
  if (!row) fail(404, 'Payout not found')
  if (row.status === 'waiting') fail(409, "The customer's payment hasn't confirmed yet")
  await db()`update payouts set status = ${input.status}, provider = ${input.status === 'sent' ? 'Money Moves' : null},
      provider_ref = ${input.providerRef ?? null}, note = ${input.note ?? null}, updated_at = now(),
      sent_at = ${input.status === 'sent' ? db()`now()` : null}
    where id = ${c.req.param('id')}`
  return c.json({ ok: true })
})

admin.get('/users', async (c) => {
  const filter = c.req.query('filter')
  const rows = await db()`select u.*,
      (select count(*)::int from goals g where g.wallet = u.wallet and g.status = 'active') as goals,
      (select coalesce(sum(saved_usdc), 0)::float from goals g where g.wallet = u.wallet and g.status = 'active') as saved
    from users u
    where true ${filter === 'genesis' ? db()`and u.is_genesis` : filter === 'skr' ? db()`and u.holds_skr` : db()``}
    order by u.last_seen desc limit 300`
  return c.json(rows.map((u) => ({ ...u, push_token: u.push_token ? 'set' : null })))
})

admin.get('/goals/summary', async (c) => {
  const rows = await db()`select lower(name) as name, count(*)::int as n, avg(price)::float as avg_price, mode() within group (order by currency) as currency
    from goals where status = 'active' group by lower(name) order by n desc limit 10`
  return c.json(rows)
})

admin.get('/alerts', async (c) => {
  const [settings, [stats]] = await Promise.all([
    getSetting<AlertSettings>('alerts', DEFAULT_ALERTS),
    db()`select count(*)::int as sent, count(*) filter (where ok)::int as delivered from push_log where created_at > now() - interval '7 days'`,
  ])
  const [paidAfter] = await db()`select count(distinct l.goal_id)::int as n from push_log l
    join payments p on p.goal_id = l.goal_id and p.created_at between l.created_at and l.created_at + interval '1 day' and p.status = 'confirmed'
    where l.created_at > now() - interval '7 days'`
  return c.json({ settings, sent: stats.sent, delivered: stats.delivered, actedOn: paidAfter.n })
})

admin.put('/alerts', async (c) => {
  const s = z
    .object({ intervalMin: z.number().int().min(1).max(60), cooldownHours: z.number().int().min(1).max(168), quietStart: z.number().int().min(0).max(23), quietEnd: z.number().int().min(0).max(23) })
    .parse(await c.req.json())
  await setSetting('alerts', s)
  await startGoalWorker()
  return c.json({ ok: true })
})

admin.post('/alerts/test', async (c) => {
  const { wallet } = z.object({ wallet: z.string().min(32).max(44) }).parse(await c.req.json())
  const [u] = await db()`select push_token from users where wallet = ${wallet}`
  if (!u?.push_token) fail(404, 'That wallet has no push token yet: open the app and allow notifications')
  const ok = await sendPush(u.push_token, 'Worth It test alert', 'Alerts are working on this phone.', {})
  return c.json({ ok })
})

admin.post('/alerts/run', async (c) => {
  await checkGoals()
  return c.json({ ok: true })
})
