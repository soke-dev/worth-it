import { Keypair } from '@solana/web3.js'
import bs58 from 'bs58'
import { config } from './config.js'
import { fail } from './http.js'

let keypair: Keypair | null = null
if (config.SPONSOR_SECRET_KEY) {
  try {
    keypair = Keypair.fromSecretKey(bs58.decode(config.SPONSOR_SECRET_KEY))
    console.log('Fee sponsor wallet:', keypair.publicKey.toBase58())
  } catch {
    console.error('SPONSOR_SECRET_KEY is not a valid base58 secret key')
  }
}

export function sponsor(): Keypair {
  if (!keypair) fail(503, 'Payments are not set up on the server yet')
  return keypair
}

export const sponsorAddress = () => keypair?.publicKey.toBase58() ?? null
