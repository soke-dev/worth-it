const SYMBOL: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€', KES: 'KSh ', GHS: 'GH₵', ZAR: 'R', INR: '₹' }
const NO_DECIMALS = new Set(['NGN', 'KES', 'JPY', 'GHS'])

export function money(n: number, currency: string) {
  const cur = currency.toUpperCase()
  const digits = NO_DECIMALS.has(cur) || n >= 10_000 ? 0 : 2
  const body = n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return SYMBOL[cur] ? `${SYMBOL[cur]}${body}` : `${body} ${cur}`
}

export function compactMoney(n: number, currency: string) {
  if (n >= 1e6) return `${SYMBOL[currency] ?? ''}${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e4) return `${SYMBOL[currency] ?? ''}${Math.round(n / 1000)}k`
  return money(n, currency)
}

/** Token amounts the way people read them: 38.0M, 6,080, 1.90, 0.0352. */
export function amount(n: number) {
  const a = Math.abs(n)
  if (a >= 1e6) return `${(n / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M`
  if (a >= 1e4) return `${(n / 1e3).toFixed(a >= 1e5 ? 0 : 1)}K`
  if (a >= 1000) return Math.round(n).toLocaleString('en-US')
  if (a >= 1) return n.toFixed(2)
  if (a === 0) return '0'
  return n.toPrecision(3)
}

export const short = (a?: string | null) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '')

export function signed(n: number, currency: string) {
  return `${n >= 0 ? '+' : '−'}${money(Math.abs(n), currency)}`
}
