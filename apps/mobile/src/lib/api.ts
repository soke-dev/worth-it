import * as SecureStore from 'expo-secure-store'
import { API_URL } from './config'

const TOKEN_KEY = 'worthit.session'
let token: string | null = null

export async function loadToken() {
  token = await SecureStore.getItemAsync(TOKEN_KEY)
  return token
}

export async function saveToken(value: string | null) {
  token = value
  if (value) await SecureStore.setItemAsync(TOKEN_KEY, value)
  else await SecureStore.deleteItemAsync(TOKEN_KEY)
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn)

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Coming back from the wallet app, Android often hands us a pooled connection that died while we were in the
 * background, so the first request or two fail before reaching the server. Retry those network-level failures
 * (never HTTP errors) a few times before telling the user there is no connection.
 */
async function fetchWithRetry(url: string, init: RequestInit) {
  const waits = [0, 400, 1200, 2500]
  for (let i = 0; ; i++) {
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 20_000)
    try {
      return await fetch(url, { ...init, signal: abort.signal })
    } catch {
      if (i >= waits.length - 1) throw new ApiError(0, 'No connection. Check your internet and try again.')
      await sleep(waits[i + 1])
    } finally {
      clearTimeout(timer)
    }
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'EXPO_PUBLIC_API_URL is not set in apps/mobile/.env')
  const res = await fetchWithRetry(`${API_URL}/v1${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (res.status === 401 && token) onUnauthorized?.()
  if (!res.ok) throw new ApiError(res.status, (json as { error?: string }).error ?? `Request failed (${res.status})`)
  return json as T
}

// Response types -------------------------------------------------------------------------------------------------

export type User = { wallet: string; currency: string; isGenesis: boolean; holdsSkr: boolean; pushEnabled: boolean; hasPushToken: boolean }

export type QuoteToken = { mint: string; symbol: string; needed: number; held: number; covers: boolean; short: number; lastMonth: number | null; series: number[]; priceFiat: number }
export type Quote = { amount: number; currency: string; usd: number; usdcRate: number; tokens: QuoteToken[]; updatedAt: string }

export type WalletToken = { mint: string; symbol: string; name: string; amount: number; priceFiat: number | null; valueFiat: number | null; change24h: number | null; status: 'offered' | 'review' | 'hidden'; reasons: string[] }
export type WalletData = { currency: string; total: number; change24h: number; tokens: WalletToken[] }

export type Goal = {
  id: string
  name: string
  price: number
  currency: string
  savedUsdc: number
  savedFiat: number
  pct: number
  covers: boolean
  walletPct: number
  best: { symbol: string; needed: number } | null
  schedule: 'none' | 'weekly' | 'monthly'
  alert: boolean
  status: string
}

export type Built = {
  paymentId: string
  transaction?: string
  noTransaction?: boolean
  payAmount: number
  paySymbol: string
  usdcAmount: number
  feeUsdc?: number
  feeWaived?: boolean
  route?: string
  priceImpact?: number
  solBufferNote?: string | null
}

export type Payment = {
  id: string
  kind: 'pay' | 'save' | 'split' | 'bank'
  label: string | null
  recipient: string
  local_amount: string | null
  currency: string | null
  pay_symbol: string
  pay_amount: string | null
  usdc_amount: string
  fee_usdc: string
  fee_waived: boolean
  route: string | null
  status: string
  signature: string | null
  created_at: string
  confirmed_at: string | null
  /** Bank payments only: the naira transfer to the shop. */
  payout?: Payout | null
}

/** A row of the Wallet tab's activity list. */
export type PaymentSummary = Pick<Payment, 'id' | 'kind' | 'label' | 'local_amount' | 'currency' | 'pay_symbol' | 'pay_amount' | 'usdc_amount' | 'status' | 'signature' | 'created_at'> & {
  payout_status: Payout['status'] | null
}

export type Payout = {
  status: 'waiting' | 'pending' | 'sent' | 'failed'
  bank_name: string
  account_number: string
  account_name: string | null
  amount_ngn: string
  provider: string | null
  provider_ref: string | null
  sent_at: string | null
}

export type BillLine = { id: string; name: string; amount: number; claimedBy: string | null; mine: boolean; paid: boolean }
export type Bill = { id: string; payer: string; isPayer: boolean; merchant: string | null; currency: string; tax: number; subtotal: number; total: number; lines: BillLine[] }
export type BillSummary = { id: string; merchant: string | null; currency: string; total: number; lines: number; paid_lines: number; isPayer: boolean; created_at: string }
