import { coinDetail, onchainToken, onchainTokenInfo, onchainTokenPools, search } from './coingecko.js'
import { cached } from './cache.js'
import { config } from './config.js'
import { db, getSetting, hasDb } from './db.js'
import { USDC, WSOL } from './solana.js'

export type KnownToken = { mint: string; symbol: string; name: string; cgId?: string; pinned?: boolean }

export const KNOWN: KnownToken[] = [
  { mint: WSOL, symbol: 'SOL', name: 'Solana', cgId: 'solana', pinned: true },
  { mint: USDC, symbol: 'USDC', name: 'USD Coin', cgId: 'usd-coin', pinned: true },
  { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', name: 'Tether', cgId: 'tether', pinned: true },
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', cgId: 'bonk' },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', cgId: 'jupiter-exchange-solana' },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF', name: 'dogwifhat', cgId: 'dogwifcoin' },
]

/** SKR, the Seeker token. Its mint comes from SKR_MINT, or is looked up on CoinGecko by symbol. */
export function skrToken(): Promise<KnownToken | null> {
  return cached('skr-token', 24 * 3600_000, async () => {
    if (config.SKR_MINT) return { mint: config.SKR_MINT, symbol: 'SKR', name: 'Seeker', pinned: true }
    try {
      const res = await search('seeker')
      const hit = (res.coins ?? []).find((c) => c.symbol.toUpperCase() === 'SKR')
      if (!hit) return null
      const detail = await coinDetail(hit.id)
      const mint = detail.platforms?.solana
      return mint ? { mint, symbol: 'SKR', name: detail.name, cgId: hit.id, pinned: true } : null
    } catch (e) {
      console.warn('SKR lookup failed', (e as Error).message)
      return null
    }
  })
}

export async function knownTokens(): Promise<KnownToken[]> {
  const skr = await skrToken()
  return skr ? [...KNOWN.slice(0, 2), skr, ...KNOWN.slice(2)] : KNOWN
}

export async function knownByMint(mint: string) {
  return (await knownTokens()).find((t) => t.mint === mint)
}

export type Rules = {
  minLiquidityUsd: number
  maxTop10Pct: number
  hideMintAuthority: boolean
  hideFreezeAuthority: boolean
  requirePrice: boolean
}

export const DEFAULT_RULES: Rules = {
  minLiquidityUsd: 50_000,
  maxTop10Pct: 60,
  hideMintAuthority: true,
  hideFreezeAuthority: true,
  requirePrice: true,
}

export type Safety = {
  mint: string
  symbol: string
  name: string
  priceUsd: number | null
  liquidityUsd: number | null
  top10Pct: number | null
  mintAuthority: boolean | null
  freezeAuthority: boolean | null
  status: 'offered' | 'review' | 'hidden'
  reasons: string[]
  cgId: string | null
  topPool: string | null
}

function authorityOn(value: string | null | undefined): boolean | null {
  if (value === undefined) return null
  if (value === null) return false
  const v = value.trim().toLowerCase()
  return !(v === '' || v === 'no' || v === 'none' || v === 'false' || v === 'renounced')
}

function money(n: number) {
  return n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString('en-US')}`
}

/** Decides whether a token may be offered for payment, from CoinGecko onchain data and the admin's rules. */
export function checkToken(mint: string): Promise<Safety> {
  return cached(`safety:${mint}`, 10 * 60_000, async () => {
    const [rules, overrides, known] = await Promise.all([
      getSetting('token_rules', DEFAULT_RULES),
      hasDb() ? db()`select status from token_overrides where mint = ${mint}` : Promise.resolve([]),
      knownByMint(mint),
    ])
    const [tok, info, pools] = await Promise.all([
      onchainToken(mint).catch(() => null),
      onchainTokenInfo(mint).catch(() => null),
      onchainTokenPools(mint).catch(() => null),
    ])
    const a = tok?.data?.attributes
    const i = info?.data?.attributes
    const poolList = (pools?.data ?? []).map((p) => ({ id: p.attributes?.address ?? p.id.replace(/^solana_/, ''), usd: Number(p.attributes?.reserve_in_usd ?? 0) }))
    poolList.sort((x, y) => y.usd - x.usd)
    const priceUsd = a?.price_usd != null ? Number(a.price_usd) : null
    const liquidityUsd = poolList.length ? poolList[0].usd : a?.total_reserve_in_usd != null ? Number(a.total_reserve_in_usd) : null
    const top10Raw = i?.holders?.distribution_percentage?.top_10
    const top10Pct = top10Raw != null && Number.isFinite(Number(top10Raw)) ? Number(top10Raw) : null
    const mintAuthority = authorityOn(i?.mint_authority)
    const freezeAuthority = authorityOn(i?.freeze_authority)

    const reasons: string[] = []
    if (rules.requirePrice && (priceUsd == null || !Number.isFinite(priceUsd))) reasons.push('No CoinGecko price')
    if (liquidityUsd != null && liquidityUsd < rules.minLiquidityUsd) reasons.push(`Best pool ${money(liquidityUsd)}`)
    if (top10Pct != null && top10Pct > rules.maxTop10Pct) reasons.push(`Top 10 hold ${Math.round(top10Pct)}%`)
    if (rules.hideMintAuthority && mintAuthority) reasons.push('Mint authority on')
    if (rules.hideFreezeAuthority && freezeAuthority) reasons.push('Freeze authority on')

    let status: Safety['status'] = reasons.length ? 'hidden' : 'offered'
    const override = overrides[0]?.status as string | undefined
    if (known?.pinned || override === 'allow') status = 'offered'
    else if (override === 'hide') status = 'hidden'
    else if (override === 'review') status = 'review'

    const result: Safety = {
      mint,
      symbol: known?.symbol ?? a?.symbol ?? i?.symbol ?? mint.slice(0, 4),
      name: known?.name ?? a?.name ?? i?.name ?? 'Unknown token',
      priceUsd,
      liquidityUsd,
      top10Pct,
      mintAuthority,
      freezeAuthority,
      status,
      reasons: known?.pinned ? [] : reasons,
      cgId: known?.cgId ?? a?.coingecko_coin_id ?? null,
      topPool: poolList[0]?.id ?? null,
    }
    if (hasDb()) {
      await db()`insert into token_checks (mint, symbol, name, price_usd, liquidity_usd, top10_pct, mint_authority, freeze_authority, status, reasons, checked_at)
        values (${mint}, ${result.symbol}, ${result.name}, ${priceUsd}, ${liquidityUsd}, ${top10Pct}, ${mintAuthority}, ${freezeAuthority}, ${status}, ${result.reasons}, now())
        on conflict (mint) do update set symbol = excluded.symbol, name = excluded.name, price_usd = excluded.price_usd,
          liquidity_usd = excluded.liquidity_usd, top10_pct = excluded.top10_pct, mint_authority = excluded.mint_authority,
          freeze_authority = excluded.freeze_authority, status = excluded.status, reasons = excluded.reasons, checked_at = now()`.catch(() => {})
    }
    return result
  })
}
