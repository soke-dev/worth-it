import type { Text } from '@infinitered/react-native-mlkit-text-recognition'

const MARKERS: [RegExp, string][] = [
  [/₦|\bNGN\b|(^|\s)N(?=\s?\d)/i, 'NGN'],
  [/KSh|\bKES\b/i, 'KES'],
  [/GH₵|₵|\bGHS\b/i, 'GHS'],
  [/\$|\bUSD\b/i, 'USD'],
  [/£|\bGBP\b/i, 'GBP'],
  [/€|\bEUR\b/i, 'EUR'],
  [/\bZAR\b|(^|\s)R(?=\s?\d)/, 'ZAR'],
]

const NUMBER = /(\d{1,3}(?:[,.\s]\d{3})+|\d+)(?:([.,])(\d{1,2}))?(?!\d)/

/** "450,000" → 450000, "1.250.000" → 1250000, "299.99" → 299.99, "80,50" → 80.5 */
export function parseAmount(text: string): number | null {
  const m = NUMBER.exec(text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0'))
  if (!m) return null
  const whole = m[1].replace(/[,.\s]/g, '')
  const value = Number(m[3] ? `${whole}.${m[3]}` : whole)
  return Number.isFinite(value) && value > 0 ? value : null
}

export type PriceCandidate = { amount: number; currency: string | null; text: string; score: number }

/** Picks the most likely price on a tag: lines with a currency marker first, then the largest text. */
export function findPrice(result: Text, fallbackCurrency: string): PriceCandidate | null {
  const candidates: PriceCandidate[] = []
  for (const block of result.blocks) {
    for (const line of block.lines) {
      const text = line.text.trim()
      if (/%|kg\b|\bg\b|ml\b|\bx\d|\d{6,}(?![,.])/i.test(text) && !/[₦$£€]/.test(text)) continue
      const amount = parseAmount(text)
      if (!amount) continue
      const marker = MARKERS.find(([re]) => re.test(text))
      const height = Math.max(1, line.frame.bottom - line.frame.top)
      const score = (marker ? 10_000 : 0) + height * 10 + (amount >= 10 ? 50 : 0)
      candidates.push({ amount, currency: marker?.[1] ?? null, text, score })
    }
  }
  candidates.sort((a, b) => b.score - a.score)
  const best = candidates[0]
  return best ? { ...best, currency: best.currency ?? fallbackCurrency } : null
}

const SKIP = /\b(sub\s?-?total|total|amount due|balance|change|cash|card|pos|paid|tender|vat|tax|service|tip|discount|thank|tel|date|time|receipt|invoice)\b/i
const TAX = /\b(vat|tax|service charge|consumption tax)\b/i

export type ReceiptLine = { name: string; amount: number }

/** Reads item lines from a receipt. Names and prices often come back as separate columns, so lines are paired by height. */
export function parseReceipt(result: Text): { lines: ReceiptLine[]; tax: number; merchant: string | null } {
  const all = result.blocks.flatMap((b) => b.lines.map((l) => ({ text: l.text.trim(), y: (l.frame.top + l.frame.bottom) / 2, h: l.frame.bottom - l.frame.top, x: l.frame.left })))
  const priceOnly = /^[₦N$£€]?\s?\d[\d,.\s]*$/
  const items: ReceiptLine[] = []
  let tax = 0
  const used = new Set<number>()
  all.forEach((line, i) => {
    const inline = /^(.*[A-Za-z].*?)\s+[₦N$£€]?\s?(\d[\d,.]*)$/.exec(line.text)
    if (inline && !SKIP.test(inline[1])) {
      const amount = parseAmount(inline[2])
      if (amount) {
        items.push({ name: tidy(inline[1]), amount })
        used.add(i)
      }
      return
    }
    if (inline && TAX.test(inline[1])) tax += parseAmount(inline[2]) ?? 0
  })
  all.forEach((line, i) => {
    if (used.has(i) || !priceOnly.test(line.text)) return
    const amount = parseAmount(line.text)
    if (!amount) return
    const partner = all
      .map((l, j) => ({ l, j }))
      .filter(({ l, j }) => j !== i && !used.has(j) && /[A-Za-z]/.test(l.text) && l.x < line.x && Math.abs(l.y - line.y) < Math.max(line.h, l.h) * 0.7)
      .sort((a, b) => Math.abs(a.l.y - line.y) - Math.abs(b.l.y - line.y))[0]
    if (!partner) return
    used.add(partner.j)
    if (TAX.test(partner.l.text)) tax += amount
    else if (!SKIP.test(partner.l.text)) items.push({ name: tidy(partner.l.text), amount })
  })
  const top = all.filter((l) => /[A-Za-z]{3}/.test(l.text)).sort((a, b) => a.y - b.y)[0]
  return { lines: items.slice(0, 40), tax, merchant: top ? tidy(top.text).slice(0, 40) : null }
}

function tidy(s: string) {
  return s.replace(/\s{2,}/g, ' ').replace(/^[^A-Za-z0-9]+/, '').trim()
}
