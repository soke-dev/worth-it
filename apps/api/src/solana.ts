import { createSolanaRpc, address as kitAddress } from '@solana/kit'
import { hasSeekerGenesisToken } from '@solana-mobile/skr-genesis-token'
import { Connection, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token'
import { cached } from './cache.js'
import { rpcUrl } from './config.js'
import { fail } from './http.js'

export const connection = new Connection(rpcUrl, 'confirmed')
const kitRpc = createSolanaRpc(rpcUrl)

export const WSOL = 'So11111111111111111111111111111111111111112'
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

export function toPublicKey(value: string, what = 'address'): PublicKey {
  try {
    const key = new PublicKey(value)
    if (!PublicKey.isOnCurve(key.toBytes()) && what === 'wallet') fail(400, `Invalid ${what}`)
    return key
  } catch {
    fail(400, `Invalid ${what}`)
  }
}

export type Holding = { mint: string; amount: number; raw: string; decimals: number; program: 'native' | 'spl' | 'token-2022' }

export function getHoldings(owner: string): Promise<Holding[]> {
  return cached(`holdings:${owner}`, 20_000, async () => {
    const key = toPublicKey(owner, 'wallet')
    const [lamports, spl, t22] = await Promise.all([
      connection.getBalance(key),
      connection.getParsedTokenAccountsByOwner(key, { programId: TOKEN_PROGRAM_ID }),
      connection.getParsedTokenAccountsByOwner(key, { programId: TOKEN_2022_PROGRAM_ID }),
    ])
    const byMint = new Map<string, Holding>()
    byMint.set(WSOL, { mint: WSOL, amount: lamports / LAMPORTS_PER_SOL, raw: String(lamports), decimals: 9, program: 'native' })
    for (const [list, program] of [[spl.value, 'spl'], [t22.value, 'token-2022']] as const) {
      for (const acc of list) {
        const info = (acc.account.data as { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null } } } }).parsed.info
        const { amount, decimals } = info.tokenAmount
        // Skip empty accounts, NFTs (0 decimals) and stray wrapped-SOL accounts (SOL is counted natively).
        if (amount === '0' || decimals === 0 || info.mint === WSOL) continue
        const raw = BigInt(amount) + BigInt(byMint.get(info.mint)?.raw ?? '0')
        byMint.set(info.mint, { mint: info.mint, raw: raw.toString(), decimals, amount: Number(raw) / 10 ** decimals, program })
      }
    }
    return [...byMint.values()]
  })
}

export function isGenesisHolder(owner: string): Promise<boolean> {
  return cached(`genesis:${owner}`, 3600_000, () => hasSeekerGenesisToken(kitRpc as never, kitAddress(owner)))
}

export async function accountsExist(keys: PublicKey[]): Promise<boolean[]> {
  const infos = await connection.getMultipleAccountsInfo(keys)
  return infos.map((i) => i !== null)
}
