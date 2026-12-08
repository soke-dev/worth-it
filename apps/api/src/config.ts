import { randomBytes } from 'node:crypto'
import { z } from 'zod'

const Env = z.object({
  PORT: z.coerce.number().default(8787),
  DATABASE_URL: z.string().optional(),
  COINGECKO_PLAN: z.enum(['demo', 'pro']).default('demo'),
  COINGECKO_API_KEY: z.string().optional(),
  HELIUS_RPC_URL: z.string().url().optional(),
  SPONSOR_SECRET_KEY: z.string().optional(),
  JWT_SECRET: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  JUPITER_API_URL: z.string().url().default('https://lite-api.jup.ag/swap/v1'),
  JUPITER_API_KEY: z.string().optional(),
  FEE_BPS: z.coerce.number().int().min(0).max(100).default(30),
  FEE_WALLET: z.string().optional(),
  // Receives the USDC for naira bank payouts; Money Moves turns it into a bank transfer to the shop.
  SETTLEMENT_WALLET: z.string().optional(),
  PAYOUT_MAX_NGN: z.coerce.number().positive().default(200_000),
  SKR_MINT: z.string().optional(),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  PRIORITY_MICROLAMPORTS: z.coerce.number().int().min(0).default(20_000),
  SPONSOR_DAILY_TX_PER_WALLET: z.coerce.number().int().default(25),
  SPONSOR_DAILY_LAMPORTS_CAP: z.coerce.number().int().default(250_000_000),
  // Domain shown in the wallet's sign-in prompt. Railway sets RAILWAY_PUBLIC_DOMAIN for the service.
  SIWS_DOMAIN: z.string().default(process.env.RAILWAY_PUBLIC_DOMAIN ?? 'localhost'),
})

const parsed = Env.safeParse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')))
if (!parsed.success) {
  console.error('Bad environment:', z.prettifyError(parsed.error))
  process.exit(1)
}

export const config = parsed.data

export const jwtSecret = new TextEncoder().encode(config.JWT_SECRET ?? randomBytes(32).toString('hex'))
if (!config.JWT_SECRET) console.warn('JWT_SECRET is not set: sessions reset on every restart.')
if (!config.COINGECKO_API_KEY) console.warn('COINGECKO_API_KEY is not set: using the keyless public API, which is heavily rate limited.')
if (!config.HELIUS_RPC_URL) console.warn('HELIUS_RPC_URL is not set: falling back to the public mainnet RPC.')
if (!config.SPONSOR_SECRET_KEY) console.warn('SPONSOR_SECRET_KEY is not set: payments are disabled.')

export const rpcUrl = config.HELIUS_RPC_URL ?? 'https://api.mainnet-beta.solana.com'
