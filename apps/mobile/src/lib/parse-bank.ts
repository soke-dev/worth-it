import type { Text } from '@infinitered/react-native-mlkit-text-recognition'

export type BankDetails = { bankName: string; accountNumber: string; accountName: string | null }

// Nigerian banks and fintechs shops commonly show on "pay by transfer" signs: [pattern, name we display].
const BANKS: [RegExp, string][] = [
  [/moniepoint/i, 'Moniepoint MFB'],
  [/\bnomba\b/i, 'Nomba'],
  [/\bopay\b|o-pay/i, 'OPay'],
  [/palm\s?pay/i, 'PalmPay'],
  [/\bkuda\b/i, 'Kuda'],
  [/\bgt\s?(bank|co)\b|guaranty\s+trust/i, 'GTBank'],
  [/\baccess\b/i, 'Access Bank'],
  [/\bzenith\b/i, 'Zenith Bank'],
  [/\buba\b|united\s+bank\s+for\s+africa/i, 'UBA'],
  [/first\s?bank|first\s+bank\s+of\s+nigeria/i, 'First Bank'],
  [/\bfcmb\b|first\s+city\s+monument/i, 'FCMB'],
  [/\bfidelity\b/i, 'Fidelity Bank'],
  [/\bsterling\b/i, 'Sterling Bank'],
  [/\bunion\s+bank\b/i, 'Union Bank'],
  [/\bwema\b|\balat\b/i, 'Wema Bank'],
  [/\bstanbic\b/i, 'Stanbic IBTC'],
  [/\becobank\b/i, 'Ecobank'],
  [/\bpolaris\b/i, 'Polaris Bank'],
  [/\bkeystone\b/i, 'Keystone Bank'],
  [/\bprovidus\b/i, 'Providus Bank'],
  [/\bjaiz\b/i, 'Jaiz Bank'],
  [/\bunity\s+bank\b/i, 'Unity Bank'],
  [/\bglobus\b/i, 'Globus Bank'],
  [/\btitan\b/i, 'Titan Trust Bank'],
  [/\bvfd\b/i, 'VFD MFB'],
  [/\bcarbon\b/i, 'Carbon'],
  [/\bpaga\b/i, 'Paga'],
  [/\b9\s?psb\b|9mobile/i, '9PSB'],
]

const NAME_LABEL = /\b(account|acct|acc|a\/c)\.?\s*name\b\s*[:\-]?\s*(.*)$/i
const NUMBER_LABEL = /\b(account|acct|acc|a\/c)\.?\s*(number|no|num)\b/i

/** A 10-digit Nigerian account number (NUBAN), allowing spaces or dashes between digit groups. */
function findNuban(text: string): string | null {
  const fixed = text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0').replace(/(?<=\d)[Il|](?=\d)/g, '1')
  for (const m of fixed.matchAll(/\d[\d\s-]{8,16}\d/g)) {
    const digits = m[0].replace(/\D/g, '')
    if (digits.length === 10) return digits
  }
  return null
}

/** Reads bank, account number and account name from a shop's "pay by transfer" sign. */
export function parseBankDetails(result: Text): BankDetails | null {
  const lines = result.blocks.flatMap((b) => b.lines.map((l) => l.text.trim())).filter(Boolean)

  // Account number: prefer the line after an "Account number" label, else any 10-digit run.
  let accountNumber: string | null = null
  for (let i = 0; i < lines.length && !accountNumber; i++) {
    if (NUMBER_LABEL.test(lines[i])) accountNumber = findNuban(lines[i]) ?? (lines[i + 1] ? findNuban(lines[i + 1]) : null)
  }
  for (let i = 0; i < lines.length && !accountNumber; i++) accountNumber = findNuban(lines[i])
  if (!accountNumber) return null

  const bankName = BANKS.find(([re]) => lines.some((l) => re.test(l)))?.[1] ?? ''

  // Account name: on the label's line after a colon, or the next line.
  let accountName: string | null = null
  for (let i = 0; i < lines.length && !accountName; i++) {
    const m = NAME_LABEL.exec(lines[i])
    if (!m) continue
    const inline = m[2]?.trim()
    const next = lines[i + 1]?.trim()
    const pick = inline && inline.length > 2 ? inline : next && /[A-Za-z]{2}/.test(next) && !findNuban(next) ? next : null
    if (pick) accountName = pick.replace(/\s{2,}/g, ' ').slice(0, 80)
  }

  return { bankName, accountNumber, accountName }
}

export const formatNuban = (n: string) => (n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n)
