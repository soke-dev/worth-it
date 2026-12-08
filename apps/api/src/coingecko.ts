import { cached } from './cache.js'
import { config } from './config.js'
import { fail } from './http.js'
import { recordCall } from './stats.js'

const BASE = config.COINGECKO_PLAN === 'pro' ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
const KEY_HEADER = config.COINGECKO_PLAN === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'

async function cg<T>(path: string, params: Record<string, string>, label: string, ttlMs: number): Promise<T> {
  const qs = new URLSearchParams(params).toString()
  const url = `${BASE}${path}${qs ? `?${qs}` : ''}`
  return cached(`cg:${url}`, ttlMs, async () => {
    const started = performance.now()
    const headers: Record<string, string> = { accept: 'application/json' }
    if (config.COINGECKO_API_KEY) headers[KEY_HEADER] = config.COINGECKO_API_KEY
    let ok = false
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) })
      if (res.status === 429) fail(429, 'Price service is busy, try again in a moment')
      if (!res.ok) fail(502, `CoinGecko ${label} returned ${res.status}`)
      const json = (await res.json()) as T
      ok = true
      return json
    } finally {
      recordCall(label, performance.now() - started, ok)
    }
  })
}

export type SimplePrice = Record<string, Record<string, number>>

export function simplePrice(ids: string[], vs: string[]) {
  return cg<SimplePrice>(
    '/simple/price',
    { ids: [...new Set(ids)].sort().join(','), vs_currencies: [...new Set(vs)].sort().join(','), include_24hr_change: 'true' },
    '/simple/price',
    30_000,
  )
}

export async function supportedFiat(): Promise<string[]> {
  return cg<string[]>('/simple/supported_vs_currencies', {}, '/simple/supported_vs_currencies', 24 * 3600_000)
}

type OnchainPrices = { data?: { attributes?: { token_prices?: Record<string, string | null> } } }

export async function onchainUsdPrices(mints: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  const unique = [...new Set(mints)].sort()
  for (let i = 0; i < unique.length; i += 30) {
    const chunk = unique.slice(i, i + 30)
    const json = await cg<OnchainPrices>(
      `/onchain/simple/networks/solana/token_price/${chunk.join(',')}`,
      {},
      '/onchain/simple/networks/solana/token_price',
      30_000,
    )
    for (const [mint, price] of Object.entries(json.data?.attributes?.token_prices ?? {})) {
      if (price != null && Number.isFinite(Number(price))) out[mint] = Number(price)
    }
  }
  return out
}

export type MarketChart = { prices: [number, number][] }

export function marketChart(id: string, vs: string, days: number) {
  return cg<MarketChart>(`/coins/${id}/market_chart`, { vs_currency: vs, days: String(days) }, '/coins/{id}/market_chart', 3600_000)
}

export type OnchainToken = {
  data?: {
    attributes?: {
      name?: string
      symbol?: string
      decimals?: number
      price_usd?: string | null
      total_reserve_in_usd?: string | null
      coingecko_coin_id?: string | null
    }
    relationships?: { top_pools?: { data?: { id: string }[] } }
  }
}

export function onchainToken(mint: string) {
  return cg<OnchainToken>(`/onchain/networks/solana/tokens/${mint}`, {}, '/onchain/networks/solana/tokens/{addr}', 300_000)
}

export type OnchainTokenInfo = {
  data?: {
    attributes?: {
      name?: string
      symbol?: string
      gt_score?: number | null
      mint_authority?: string | null
      freeze_authority?: string | null
      holders?: { count?: number | null; distribution_percentage?: Record<string, string | number | null> } | null
    }
  }
}

export function onchainTokenInfo(mint: string) {
  return cg<OnchainTokenInfo>(`/onchain/networks/solana/tokens/${mint}/info`, {}, '/onchain/networks/solana/tokens/{addr}/info', 600_000)
}

export type OnchainPools = { data?: { id: string; attributes?: { address?: string; reserve_in_usd?: string | null; name?: string } }[] }

export function onchainTokenPools(mint: string) {
  return cg<OnchainPools>(`/onchain/networks/solana/tokens/${mint}/pools`, {}, '/onchain/networks/solana/tokens/{addr}/pools', 120_000)
}

export type Ohlcv = { data?: { attributes?: { ohlcv_list?: [number, number, number, number, number, number][] } } }

export function poolDailyOhlcv(pool: string) {
  return cg<Ohlcv>(`/onchain/networks/solana/pools/${pool}/ohlcv/day`, { limit: '31', currency: 'usd' }, '/onchain/networks/solana/pools/{pool}/ohlcv/day', 3600_000)
}

export type SearchResult = { coins?: { id: string; name: string; symbol: string; market_cap_rank?: number | null }[] }

export function search(query: string) {
  return cg<SearchResult>('/search', { query }, '/search', 24 * 3600_000)
}

export type CoinDetail = { id: string; symbol: string; name: string; platforms?: Record<string, string | null> }

export function coinDetail(id: string) {
  return cg<CoinDetail>(
    `/coins/${id}`,
    { localization: 'false', tickers: 'false', market_data: 'false', community_data: 'false', developer_data: 'false', sparkline: 'false' },
    '/coins/{id}',
    24 * 3600_000,
  )
}
