import { marketChart, onchainUsdPrices, poolDailyOhlcv, simplePrice, supportedFiat } from './coingecko.js'
import { fail } from './http.js'
import { getHoldings, USDC, WSOL, type Holding } from './solana.js'
import { checkToken, knownTokens, type KnownToken } from './tokens.js'

export async function assertFiat(code: string) {
  const fiat = code.toLowerCase()
  const list = await supportedFiat()
  if (!list.includes(fiat)) fail(400, `Unsupported currency ${code}`)
  return fiat
}

export async function usdToFiat(fiat: string) {
  if (fiat === 'usd') return 1
  const p = await simplePrice(['usd-coin'], [fiat])
  const rate = p['usd-coin']?.[fiat]
  if (!rate) fail(502, 'No exchange rate')
  return rate
}

export type Price = { priceFiat: number; priceUsd: number; change24h: number | null }

/** Prices for the given tokens in the given fiat currency: CoinGecko ids where known, onchain prices otherwise. */
export async function priceTokens(tokens: { mint: string; cgId?: string | null }[], fiat: string) {
  const out = new Map<string, Price>()
  const withId = tokens.filter((t) => t.cgId)
  const withoutId = tokens.filter((t) => !t.cgId)
  const [simple, onchain, fx] = await Promise.all([
    withId.length ? simplePrice(withId.map((t) => t.cgId!), [fiat, 'usd']) : Promise.resolve({}),
    withoutId.length ? onchainUsdPrices(withoutId.map((t) => t.mint)) : Promise.resolve({} as Record<string, number>),
    usdToFiat(fiat),
  ])
  for (const t of withId) {
    const p = (simple as Record<string, Record<string, number>>)[t.cgId!]
    if (p?.[fiat] && p.usd) out.set(t.mint, { priceFiat: p[fiat], priceUsd: p.usd, change24h: p[`${fiat}_24h_change`] ?? null })
  }
  for (const t of withoutId) {
    const usd = onchain[t.mint]
    if (usd) out.set(t.mint, { priceFiat: usd * fx, priceUsd: usd, change24h: null })
  }
  return out
}

/** Daily prices in fiat over the last 30 days, oldest first. */
export async function history(t: { mint: string; cgId?: string | null; topPool?: string | null }, fiat: string): Promise<number[]> {
  try {
    if (t.cgId) {
      const chart = await marketChart(t.cgId, fiat, 30)
      const pts = chart.prices
      if (pts.length > 40) {
        const step = Math.floor(pts.length / 30)
        const daily = pts.filter((_, i) => i % step === 0).map((p) => p[1])
        daily[daily.length - 1] = pts[pts.length - 1][1]
        return daily
      }
      return pts.map((p) => p[1])
    }
    if (t.topPool) {
      const [ohlcv, fx] = await Promise.all([poolDailyOhlcv(t.topPool), usdToFiat(fiat)])
      const list = ohlcv.data?.attributes?.ohlcv_list ?? []
      return [...list].sort((a, b) => a[0] - b[0]).map((c) => c[4] * fx)
    }
  } catch (e) {
    console.warn('history', t.mint, (e as Error).message)
  }
  return []
}

export type WalletToken = {
  mint: string
  symbol: string
  name: string
  amount: number
  decimals: number
  priceFiat: number | null
  valueFiat: number | null
  change24h: number | null
  status: 'offered' | 'review' | 'hidden'
  reasons: string[]
  cgId: string | null
  topPool: string | null
}

export async function walletTokens(wallet: string, fiat: string): Promise<WalletToken[]> {
  const [holdings, known] = await Promise.all([getHoldings(wallet), knownTokens()])
  const byMint = new Map<string, Holding>(holdings.map((h) => [h.mint, h]))
  // Always show SOL and USDC (and SKR when known), even at zero, then anything else held.
  const mints = [...new Set([WSOL, USDC, ...known.filter((k) => k.symbol === 'SKR').map((k) => k.mint), ...holdings.map((h) => h.mint)])].slice(0, 30)
  const safety = await Promise.all(mints.map((m) => checkToken(m).catch(() => null)))
  const info = mints.map((mint, i) => {
    const k: KnownToken | undefined = known.find((t) => t.mint === mint)
    const s = safety[i]
    return { mint, symbol: k?.symbol ?? s?.symbol ?? mint.slice(0, 4), name: k?.name ?? s?.name ?? 'Token', cgId: k?.cgId ?? s?.cgId ?? null, s }
  })
  const prices = await priceTokens(info, fiat)
  return info
    .map(({ mint, symbol, name, cgId, s }) => {
      const h = byMint.get(mint)
      const p = prices.get(mint)
      const amount = h?.amount ?? 0
      return {
        mint,
        symbol,
        name,
        amount,
        decimals: h?.decimals ?? (mint === WSOL ? 9 : 6),
        priceFiat: p?.priceFiat ?? null,
        valueFiat: p ? p.priceFiat * amount : null,
        change24h: p?.change24h ?? null,
        status: s?.status ?? (p ? 'review' : 'hidden'),
        reasons: s?.reasons ?? ['Could not check this token'],
        cgId,
        topPool: s?.topPool ?? null,
      } satisfies WalletToken
    })
    .sort((a, b) => (b.valueFiat ?? 0) - (a.valueFiat ?? 0))
}

/** SOL left over for the temporary wrapped-SOL account a swap opens and closes. */
export const SOL_SWAP_BUFFER = 0.0025

export type QuoteToken = {
  mint: string
  symbol: string
  needed: number
  held: number
  covers: boolean
  short: number
  lastMonth: number | null
  series: number[]
  priceFiat: number
}

export async function quoteLocal(amount: number, fiat: string, wallet?: string) {
  if (!(amount > 0) || amount > 1e12) fail(400, 'Invalid amount')
  const fx = await usdToFiat(fiat)
  const known = await knownTokens()
  const tokens: WalletToken[] = wallet
    ? await walletTokens(wallet, fiat)
    : (await priceTokens(known, fiat).then((prices) =>
        known
          .filter((k) => ['SOL', 'USDC', 'SKR'].includes(k.symbol))
          .map((k) => ({ mint: k.mint, symbol: k.symbol, name: k.name, amount: 0, decimals: 0, priceFiat: prices.get(k.mint)?.priceFiat ?? null, valueFiat: 0, change24h: null, status: 'offered' as const, reasons: [], cgId: k.cgId ?? null, topPool: null })),
      ))
  const offered = tokens.filter((t) => t.status === 'offered' && t.priceFiat)
  const rows: QuoteToken[] = await Promise.all(
    offered.map(async (t) => {
      const needed = amount / t.priceFiat!
      const series = (await history(t, fiat)).filter((p) => p > 0).map((p) => amount / p)
      const buffer = t.mint === WSOL ? SOL_SWAP_BUFFER : 0
      const covers = t.amount >= needed * 1.01 + buffer
      return {
        mint: t.mint,
        symbol: t.symbol,
        needed,
        held: t.amount,
        covers,
        short: covers ? 0 : Math.max(0, needed * 1.01 + buffer - t.amount),
        lastMonth: series.length ? series[0] : null,
        series: series.length ? [...series.slice(0, -1), needed] : [],
        priceFiat: t.priceFiat!,
      }
    }),
  )
  const order = ['SOL', 'USDC', 'SKR']
  rows.sort((a, b) => {
    const ia = order.indexOf(a.symbol)
    const ib = order.indexOf(b.symbol)
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    return b.held * b.priceFiat - a.held * a.priceFiat
  })
  return { amount, currency: fiat.toUpperCase(), usd: amount / fx, usdcRate: fx, tokens: rows, updatedAt: new Date().toISOString() }
}
