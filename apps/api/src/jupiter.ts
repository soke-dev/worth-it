import { config } from './config.js'
import { fail } from './http.js'

export type JupQuote = {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  otherAmountThreshold: string
  swapMode: 'ExactIn' | 'ExactOut'
  slippageBps: number
  priceImpactPct: string
  routePlan: { swapInfo: { label?: string } }[]
}

export type JupIx = { programId: string; accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[]; data: string }

export type JupSwapIxs = {
  computeBudgetInstructions: JupIx[]
  setupInstructions: JupIx[]
  swapInstruction: JupIx
  cleanupInstruction?: JupIx | null
  otherInstructions?: JupIx[]
  addressLookupTableAddresses: string[]
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' }
  if (config.JUPITER_API_KEY) h['x-api-key'] = config.JUPITER_API_KEY
  return h
}

export async function quote(params: { inputMint: string; outputMint: string; amount: bigint; swapMode: 'ExactIn' | 'ExactOut'; slippageBps?: number }) {
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amount.toString(),
    swapMode: params.swapMode,
    slippageBps: String(params.slippageBps ?? 50),
    maxAccounts: '40',
    restrictIntermediateTokens: 'true',
  })
  const res = await fetch(`${config.JUPITER_API_URL}/quote?${qs}`, { headers: headers(), signal: AbortSignal.timeout(10_000) })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    if (res.status === 400 && /route/i.test(body)) fail(422, 'No swap route for this token right now')
    fail(502, `Swap quote failed (${res.status})`)
  }
  return (await res.json()) as JupQuote
}

export async function swapInstructions(q: JupQuote, userPublicKey: string) {
  const res = await fetch(`${config.JUPITER_API_URL}/swap-instructions`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ quoteResponse: q, userPublicKey, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: false }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) fail(502, `Swap build failed (${res.status})`)
  return (await res.json()) as JupSwapIxs
}

export function routeLabel(q: JupQuote) {
  const labels = [...new Set(q.routePlan.map((r) => r.swapInfo.label).filter(Boolean))]
  return labels.length ? labels.join(' + ') : 'Jupiter'
}
