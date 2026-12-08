export type TransferRequest = {
  recipient: string
  amount: number | null
  splToken: string | null
  references: string[]
  label: string | null
  message: string | null
  memo: string | null
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

/** Parses a Solana Pay transfer request: solana:<recipient>?amount=&spl-token=&reference=&label=&message=&memo= */
export function parseSolanaPay(url: string): TransferRequest | { error: string } {
  if (!url.startsWith('solana:')) return { error: 'Not a Solana Pay code' }
  const rest = url.slice('solana:'.length)
  if (/^https?%3A|^https?:/i.test(rest)) return { error: 'This shop uses a Solana Pay transaction request, which Worth It does not support yet.' }
  const [path, query = ''] = rest.split('?')
  const recipient = decodeURIComponent(path)
  if (!BASE58.test(recipient)) return { error: 'The QR code has an invalid recipient' }
  const params = new URLSearchParams(query)
  const amountRaw = params.get('amount')
  const amount = amountRaw ? Number(amountRaw) : null
  if (amountRaw && !(amount! > 0)) return { error: 'The QR code has an invalid amount' }
  return {
    recipient,
    amount,
    splToken: params.get('spl-token'),
    references: params.getAll('reference').filter((r) => BASE58.test(r)),
    label: params.get('label'),
    message: params.get('message'),
    memo: params.get('memo'),
  }
}
