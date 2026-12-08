import { Hono } from 'hono'
import { z } from 'zod'
import { issueNonce, optionalUser, requireUser, verifySignIn } from '../auth.js'
import { config } from '../config.js'
import { db, hasDb } from '../db.js'
import { fail } from '../http.js'
import { assertFiat, quoteLocal, SOL_SWAP_BUFFER, usdToFiat, walletTokens } from '../pricing.js'
import { getHoldings, USDC, WSOL } from '../solana.js'
import { sponsorAddress } from '../sponsor.js'
import { checkToken, skrToken } from '../tokens.js'
import { assertWithinLimits, buildSponsoredTx, submitSigned } from '../txbuilder.js'
import { publicUser, touchUser } from '../users.js'

type Env = { Variables: { wallet: string } }

async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const json = await req.json().catch(() => fail(400, 'Expected a JSON body'))
  const parsed = schema.safeParse(json)
  if (!parsed.success) fail(400, z.prettifyError(parsed.error))
  return parsed.data
}

const toAtomic = (usdc: number) => BigInt(Math.round(usdc * 1e6))
const fromAtomic = (atomic: bigint, decimals: number) => Number(atomic) / 10 ** decimals

export const app = new Hono<Env>()

app.get('/config', async (c) => {
  const skr = await skrToken()
  return c.json({
    usdcMint: USDC,
    solMint: WSOL,
    skrMint: skr?.mint ?? null,
    sponsor: sponsorAddress(),
    feeBps: config.FEE_WALLET ? config.FEE_BPS : 0,
    siwsDomain: config.SIWS_DOMAIN,
    attribution: { text: 'Prices by CoinGecko', url: 'https://www.coingecko.com' },
  })
})

app.post('/auth/nonce', (c) => c.json(issueNonce()))

app.post('/auth/verify', async (c) => {
  const input = await body(c.req.raw, z.object({ address: z.string(), signedMessage: z.string(), signature: z.string() }))
  const token = await verifySignIn(input)
  const user = await touchUser(input.address)
  return c.json({ token, user: publicUser(user) })
})

app.get('/me', requireUser, async (c) => c.json(publicUser(await touchUser(c.var.wallet))))

app.patch('/me', requireUser, async (c) => {
  const input = await body(
    c.req.raw,
    z.object({ currency: z.string().min(3).max(5).optional(), pushToken: z.string().max(200).nullable().optional(), pushEnabled: z.boolean().optional(), tz: z.string().max(60).optional() }),
  )
  if (input.currency) await assertFiat(input.currency)
  if (input.pushToken !== undefined) await db()`update users set push_token = ${input.pushToken} where wallet = ${c.var.wallet}`
  const [u] = await db()`update users set
      currency = coalesce(${input.currency?.toUpperCase() ?? null}, currency),
      push_enabled = coalesce(${input.pushEnabled ?? null}, push_enabled),
      tz = coalesce(${input.tz ?? null}, tz)
    where wallet = ${c.var.wallet} returning *`
  return c.json(publicUser(u))
})

app.get('/wallet', requireUser, async (c) => {
  const [u] = await db()`select currency from users where wallet = ${c.var.wallet}`
  const fiat = (c.req.query('currency') ?? u?.currency ?? 'NGN').toLowerCase()
  await assertFiat(fiat)
  const tokens = await walletTokens(c.var.wallet, fiat)
  const total = tokens.filter((t) => t.status !== 'hidden').reduce((s, t) => s + (t.valueFiat ?? 0), 0)
  const prev = tokens.reduce((s, t) => s + (t.valueFiat && t.change24h != null ? t.valueFiat / (1 + t.change24h / 100) : t.valueFiat ?? 0), 0)
  return c.json({ currency: fiat.toUpperCase(), total, change24h: total - prev, tokens })
})

app.get('/quote', optionalUser, async (c) => {
  const amount = Number(c.req.query('amount'))
  const fiat = await assertFiat(c.req.query('currency') ?? 'NGN')
  const q = await quoteLocal(amount, fiat, c.var.wallet)
  if (hasDb() && c.req.query('source') === 'scan') {
    await db()`insert into scans (wallet, amount, currency) values (${c.var.wallet ?? null}, ${amount}, ${fiat.toUpperCase()})`.catch(() => {})
  }
  return c.json(q)
})

app.get('/tokens/:mint/check', async (c) => c.json(await checkToken(c.req.param('mint'))))

// Goals ----------------------------------------------------------------------------------------------------------

app.get('/goals', requireUser, async (c) => {
  const goals = await db()`select * from goals where wallet = ${c.var.wallet} and status <> 'archived' order by created_at desc`
  const currencies = [...new Set(goals.map((g) => String(g.currency).toLowerCase()))]
  const [rates, tokensByFiat] = await Promise.all([
    Promise.all(currencies.map(async (f) => [f, await usdToFiat(f)] as const)).then((e) => new Map(e)),
    Promise.all(currencies.map(async (f) => [f, await walletTokens(c.var.wallet, f).catch(() => [])] as const)).then((e) => new Map(e)),
  ])
  return c.json(
    goals.map((g) => {
      const fiat = String(g.currency).toLowerCase()
      const price = Number(g.price)
      const savedFiat = Number(g.saved_usdc) * (rates.get(fiat) ?? 0)
      const offered = (tokensByFiat.get(fiat) ?? []).filter((t) => t.status === 'offered' && t.priceFiat)
      const walletValue = offered.reduce((s, t) => s + (t.valueFiat ?? 0), 0)
      const best = offered.find((t) => (t.valueFiat ?? 0) >= price) ?? offered.find((t) => t.symbol === 'SOL') ?? offered[0]
      return {
        id: g.id,
        name: g.name,
        price,
        currency: g.currency,
        savedUsdc: Number(g.saved_usdc),
        savedFiat,
        pct: price > 0 ? Math.min(100, (savedFiat / price) * 100) : 0,
        covers: walletValue >= price,
        walletPct: price > 0 ? Math.min(100, (walletValue / price) * 100) : 0,
        best: best?.priceFiat ? { symbol: best.symbol, needed: price / best.priceFiat } : null,
        schedule: g.schedule,
        alert: g.alert,
        status: g.status,
        createdAt: g.created_at,
      }
    }),
  )
})

const GoalInput = z.object({
  name: z.string().trim().min(1).max(60),
  price: z.number().positive().max(1e12),
  currency: z.string().min(3).max(5),
  schedule: z.enum(['none', 'weekly', 'monthly']).default('none'),
  alert: z.boolean().default(true),
})

app.post('/goals', requireUser, async (c) => {
  const g = await body(c.req.raw, GoalInput)
  await assertFiat(g.currency)
  const [row] = await db()`insert into goals (wallet, name, price, currency, schedule, alert)
    values (${c.var.wallet}, ${g.name}, ${g.price}, ${g.currency.toUpperCase()}, ${g.schedule}, ${g.alert}) returning id`
  return c.json({ id: row.id }, 201)
})

app.patch('/goals/:id', requireUser, async (c) => {
  const g = await body(c.req.raw, GoalInput.partial().extend({ status: z.enum(['active', 'bought', 'archived']).optional() }))
  const [row] = await db()`update goals set
      name = coalesce(${g.name ?? null}, name), price = coalesce(${g.price ?? null}, price),
      schedule = coalesce(${g.schedule ?? null}, schedule), alert = coalesce(${g.alert ?? null}, alert),
      status = coalesce(${g.status ?? null}, status)
    where id = ${c.req.param('id')} and wallet = ${c.var.wallet} returning id`
  if (!row) fail(404, 'Goal not found')
  return c.json({ ok: true })
})

// Bills (Split) --------------------------------------------------------------------------------------------------

app.post('/bills', requireUser, async (c) => {
  const b = await body(
    c.req.raw,
    z.object({
      merchant: z.string().max(80).optional(),
      currency: z.string().min(3).max(5),
      tax: z.number().min(0).default(0),
      people: z.number().int().min(2).max(50).default(2),
      lines: z.array(z.object({ name: z.string().trim().min(1).max(80), amount: z.number().positive() })).min(1).max(60),
    }),
  )
  await assertFiat(b.currency)
  const [bill] = await db()`insert into bills (payer, merchant, currency, tax, people)
    values (${c.var.wallet}, ${b.merchant ?? null}, ${b.currency.toUpperCase()}, ${b.tax}, ${b.people}) returning id`
  for (const [i, l] of b.lines.entries()) {
    await db()`insert into bill_lines (bill_id, name, amount, position) values (${bill.id}, ${l.name}, ${l.amount}, ${i})`
  }
  return c.json({ id: bill.id }, 201)
})

app.get('/bills', requireUser, async (c) => {
  const rows = await db()`select b.id, b.merchant, b.currency, b.payer, b.created_at,
      (select coalesce(sum(amount), 0)::float from bill_lines where bill_id = b.id) + b.tax::float as total,
      (select count(*)::int from bill_lines where bill_id = b.id) as lines,
      (select count(*)::int from bill_lines where bill_id = b.id and (paid_payment_id is not null)) as paid_lines
    from bills b
    where b.payer = ${c.var.wallet} or exists (select 1 from bill_lines l where l.bill_id = b.id and l.claimed_by = ${c.var.wallet})
    order by b.created_at desc limit 20`
  return c.json(rows.map((r) => ({ ...r, isPayer: r.payer === c.var.wallet })))
})

export async function loadBill(id: string) {
  const [bill] = await db()`select * from bills where id = ${id}`
  if (!bill) fail(404, 'Bill not found')
  const lines = await db()`select l.*, p.status as pay_status from bill_lines l left join payments p on p.id = l.paid_payment_id
    where l.bill_id = ${id} order by l.position`
  const subtotal = lines.reduce((s, l) => s + Number(l.amount), 0)
  return { bill, lines, subtotal }
}

app.get('/bills/:id', optionalUser, async (c) => {
  const { bill, lines, subtotal } = await loadBill(c.req.param('id'))
  const me = c.var.wallet
  return c.json({
    id: bill.id,
    payer: bill.payer,
    isPayer: me === bill.payer,
    merchant: bill.merchant,
    currency: bill.currency,
    tax: Number(bill.tax),
    subtotal,
    total: subtotal + Number(bill.tax),
    lines: lines.map((l) => ({
      id: l.id,
      name: l.name,
      amount: Number(l.amount),
      claimedBy: l.claimed_by,
      mine: !!me && l.claimed_by === me,
      paid: l.pay_status === 'confirmed' || (bill.payer === l.claimed_by && !!l.claimed_by),
    })),
  })
})

app.post('/bills/:id/claim', requireUser, async (c) => {
  const { lineIds, release } = await body(c.req.raw, z.object({ lineIds: z.array(z.uuid()).min(1).max(60), release: z.boolean().default(false) }))
  const id = c.req.param('id')
  await touchUser(c.var.wallet)
  if (release) {
    await db()`update bill_lines set claimed_by = null where bill_id = ${id} and id = any(${lineIds}) and claimed_by = ${c.var.wallet} and paid_payment_id is null`
  } else {
    await db()`update bill_lines set claimed_by = ${c.var.wallet} where bill_id = ${id} and id = any(${lineIds}) and claimed_by is null`
  }
  return c.json({ ok: true })
})

// Payments -------------------------------------------------------------------------------------------------------

const BankDetails = z.object({
  bankName: z.string().trim().min(2).max(60),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be 10 digits'),
  accountName: z.string().trim().max(80).optional(),
})

const BuildInput = z.object({
  kind: z.enum(['pay', 'save', 'split', 'bank']),
  // bank: pay a shop's Nigerian bank account in naira
  bank: BankDetails.optional(),
  payMint: z.string().min(32).max(44),
  // pay: a Solana Pay transfer request, or a local price to convert
  recipient: z.string().min(32).max(44).optional(),
  usdcAmount: z.number().positive().max(1_000_000).optional(),
  amount: z.number().positive().optional(),
  currency: z.string().min(3).max(5).optional(),
  references: z.array(z.string().min(32).max(44)).max(5).optional(),
  label: z.string().max(80).optional(),
  message: z.string().max(120).optional(),
  goalId: z.uuid().optional(),
  billId: z.uuid().optional(),
})

app.post('/pay/build', requireUser, async (c) => {
  const input = await body(c.req.raw, BuildInput)
  const wallet = c.var.wallet
  const user = await touchUser(wallet)
  await assertWithinLimits(wallet)

  let recipient = input.recipient
  let usdc = input.usdcAmount
  let localAmount = input.amount ?? null
  let currency = input.currency?.toUpperCase() ?? null
  let lineIds: string[] | null = null
  let label = input.label ?? null

  if (input.kind === 'save') {
    if (!input.goalId) fail(400, 'goalId is required to save')
    const [goal] = await db()`select * from goals where id = ${input.goalId} and wallet = ${wallet}`
    if (!goal) fail(404, 'Goal not found')
    recipient = wallet
    label = goal.name
    currency = currency ?? goal.currency
  }
  if (input.kind === 'split') {
    if (!input.billId) fail(400, 'billId is required to pay a split')
    const { bill, lines, subtotal } = await loadBill(input.billId)
    if (bill.payer === wallet) fail(400, 'You paid this bill')
    const mine = lines.filter((l) => l.claimed_by === wallet && !l.paid_payment_id)
    if (!mine.length) fail(400, 'Claim at least one line first')
    const share = mine.reduce((s, l) => s + Number(l.amount), 0)
    localAmount = share + (subtotal > 0 ? (Number(bill.tax) * share) / subtotal : 0)
    currency = bill.currency
    recipient = bill.payer
    lineIds = mine.map((l) => l.id)
    label = bill.merchant ? `Split at ${bill.merchant}` : 'Split'
    usdc = undefined
  }
  if (input.kind === 'bank') {
    if (!input.bank) fail(400, 'bank details are required')
    if (!config.SETTLEMENT_WALLET) fail(503, "Bank payouts aren't switched on yet")
    if (!localAmount) fail(400, 'amount is required')
    if (localAmount > config.PAYOUT_MAX_NGN) fail(400, `Bank payouts are limited to ₦${config.PAYOUT_MAX_NGN.toLocaleString('en')} for now`)
    currency = 'NGN'
    recipient = config.SETTLEMENT_WALLET
    label = input.bank.accountName || input.bank.bankName
    usdc = undefined
  }
  if (!recipient) fail(400, 'recipient is required')
  if (usdc == null) {
    if (!localAmount || !currency) fail(400, 'Give usdcAmount, or amount and currency')
    const fiat = await assertFiat(currency)
    usdc = localAmount / (await usdToFiat(fiat))
  }
  usdc = Math.ceil(usdc * 1e6) / 1e6
  if (usdc < 0.01) fail(400, 'Amount is too small')

  const safety = await checkToken(input.payMint)
  if (safety.status !== 'offered') fail(422, `${safety.symbol} can't be used to pay: ${safety.reasons.join(', ') || 'under review'}`)

  const feeWaived = !!user.is_genesis
  const feeUsdc = input.kind === 'save' || feeWaived || !config.FEE_WALLET ? 0 : Math.ceil(usdc * config.FEE_BPS * 100) / 1e6
  const [{ id: paymentId }] = await db()`insert into payments (wallet, kind, label, recipient, local_amount, currency, pay_mint, pay_symbol, usdc_amount, fee_usdc, fee_waived, reference, goal_id, bill_id, line_ids, signer)
    values (${wallet}, ${input.kind}, ${label}, ${recipient}, ${localAmount}, ${currency}, ${input.payMint}, ${safety.symbol}, ${usdc}, ${feeUsdc}, ${feeWaived && !!config.FEE_WALLET},
      ${input.references?.[0] ?? null}, ${input.goalId ?? null}, ${input.billId ?? null}, ${lineIds}, 'mwa') returning id`
  if (input.kind === 'bank' && input.bank) {
    await db()`insert into payouts (payment_id, wallet, bank_name, account_number, account_name, amount_ngn, usdc_amount)
      values (${paymentId}, ${wallet}, ${input.bank.bankName}, ${input.bank.accountNumber}, ${input.bank.accountName ?? null}, ${localAmount}, ${usdc})`
  }

  // Saving USDC needs no transaction: it already sits in the wallet, so we only set it aside for the goal.
  if (input.kind === 'save' && input.payMint === USDC) {
    await db()`update payments set status = 'confirmed', confirmed_at = now(), pay_amount = ${usdc} where id = ${paymentId}`
    await db()`update goals set saved_usdc = saved_usdc + ${usdc} where id = ${input.goalId!}`
    return c.json({ paymentId, noTransaction: true, usdcAmount: usdc, payAmount: usdc, paySymbol: 'USDC' })
  }

  try {
    const built = await buildSponsoredTx({
      wallet,
      payMint: input.payMint,
      recipient,
      usdcAtomic: toAtomic(usdc),
      feeAtomic: toAtomic(feeUsdc),
      references: input.references,
      memo: input.message ?? (input.kind === 'split' ? 'Worth It split' : input.kind === 'bank' ? 'Worth It bank payout' : undefined),
    })
    const decimals = input.payMint === WSOL ? 9 : (await getHoldings(wallet)).find((h) => h.mint === input.payMint)?.decimals ?? 6
    const payAmount = fromAtomic(built.payAtomic, decimals)
    await db()`update payments set message_b64 = ${built.messageB64}, last_valid_block_height = ${built.lastValidBlockHeight},
        pay_amount = ${payAmount}, route = ${built.route}, price_impact = ${built.priceImpact}, sponsor_lamports = ${built.sponsorLamports}
      where id = ${paymentId}`
    return c.json({
      paymentId,
      transaction: built.transaction,
      payAmount,
      paySymbol: safety.symbol,
      payMint: input.payMint,
      usdcAmount: usdc,
      feeUsdc,
      feeWaived,
      route: built.route,
      priceImpact: built.priceImpact,
      networkFeePaidBy: 'Worth It',
      solBufferNote: input.payMint === WSOL ? `Keep about ${SOL_SWAP_BUFFER} SOL extra: the swap briefly opens a wrapped SOL account and refunds it.` : null,
    })
  } catch (e) {
    await db()`update payments set status = 'failed', error = ${(e as Error).message.slice(0, 500)} where id = ${paymentId}`
    throw e
  }
})

app.post('/pay/submit', requireUser, async (c) => {
  const input = await body(c.req.raw, z.object({ paymentId: z.uuid(), signedTransaction: z.string().min(100) }))
  return c.json(await submitSigned(input.paymentId, c.var.wallet, input.signedTransaction))
})

app.get('/payments', requireUser, async (c) => {
  const rows = await db()`select p.id, p.kind, p.label, p.local_amount, p.currency, p.pay_symbol, p.pay_amount, p.usdc_amount, p.fee_usdc, p.fee_waived, p.route, p.status, p.signature, p.created_at,
      o.status as payout_status
    from payments p left join payouts o on o.payment_id = p.id
    where p.wallet = ${c.var.wallet} and p.status <> 'built' order by p.created_at desc limit 50`
  return c.json(rows)
})

app.get('/payments/:id', requireUser, async (c) => {
  const [row] = await db()`select id, kind, label, recipient, local_amount, currency, pay_symbol, pay_amount, usdc_amount, fee_usdc, fee_waived, route, status, signature, created_at, confirmed_at
    from payments where id = ${c.req.param('id')} and wallet = ${c.var.wallet}`
  if (!row) fail(404, 'Payment not found')
  const [payout] = row.kind === 'bank'
    ? await db()`select status, bank_name, account_number, account_name, amount_ngn, provider, provider_ref, updated_at, sent_at from payouts where payment_id = ${row.id}`
    : []
  return c.json({ ...row, payout: payout ?? null })
})
