import { randomBytes, timingSafeEqual } from 'node:crypto'
import { PublicKey } from '@solana/web3.js'
import { createMiddleware } from 'hono/factory'
import { jwtVerify, SignJWT } from 'jose'
import nacl from 'tweetnacl'
import { config, jwtSecret } from './config.js'
import { fail } from './http.js'

const nonces = new Map<string, number>()

export function issueNonce() {
  const now = Date.now()
  for (const [n, exp] of nonces) if (exp < now) nonces.delete(n)
  const nonce = randomBytes(12).toString('base64url')
  nonces.set(nonce, now + 5 * 60_000)
  return { nonce, domain: config.SIWS_DOMAIN, issuedAt: new Date(now).toISOString() }
}

function decodeB64Text(bytes: Buffer) {
  const text = bytes.toString('latin1').trim()
  return /^[A-Za-z0-9+/_-]+={0,2}$/.test(text) ? Buffer.from(text, 'base64') : bytes
}

/** Verifies a Sign In With Solana result: the message must be ours, carry a fresh nonce, and be signed by the address. */
export async function verifySignIn(input: { address: string; signedMessage: string; signature: string }) {
  let key: PublicKey
  try {
    key = new PublicKey(input.address)
  } catch {
    fail(400, 'Invalid address')
  }
  let message: Buffer = Buffer.from(input.signedMessage, 'base64')
  let signature: Buffer = Buffer.from(input.signature, 'base64')
  // Some wallet libraries hand back the wallet's base64 text as raw bytes instead of decoding it.
  if (signature.length !== 64) signature = decodeB64Text(signature)
  if (!message.includes(' wants you to sign in')) message = decodeB64Text(message)
  if (signature.length !== 64 || !nacl.sign.detached.verify(message, signature, key.toBytes())) fail(401, 'Signature does not match')
  const text = message.toString('utf8')
  if (!text.startsWith(`${config.SIWS_DOMAIN} wants you to sign in with your Solana account:`)) fail(401, 'Sign-in message is not for Worth It')
  if (!text.split('\n').some((l) => l.trim() === input.address)) fail(401, 'Sign-in message is for another account')
  const nonce = /\nNonce: (\S+)/.exec(text)?.[1]
  if (!nonce || !nonces.has(nonce) || nonces.get(nonce)! < Date.now()) fail(401, 'Sign-in expired, please try again')
  nonces.delete(nonce)
  const token = await new SignJWT({ role: 'user' }).setProtectedHeader({ alg: 'HS256' }).setSubject(input.address).setIssuedAt().setExpirationTime('30d').sign(jwtSecret)
  return token
}

export async function adminLogin(password: string) {
  if (!config.ADMIN_PASSWORD) fail(503, 'ADMIN_PASSWORD is not set on the server')
  const a = Buffer.from(password)
  const b = Buffer.from(config.ADMIN_PASSWORD)
  if (a.length !== b.length || !timingSafeEqual(a, b)) fail(401, 'Wrong password')
  return new SignJWT({ role: 'admin' }).setProtectedHeader({ alg: 'HS256' }).setSubject('admin').setIssuedAt().setExpirationTime('12h').sign(jwtSecret)
}

async function readToken(header: string | undefined) {
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, jwtSecret, { algorithms: ['HS256'] })
    return payload
  } catch {
    return null
  }
}

export const requireUser = createMiddleware<{ Variables: { wallet: string } }>(async (c, next) => {
  const p = await readToken(c.req.header('authorization'))
  if (!p || p.role !== 'user' || !p.sub) fail(401, 'Please sign in again')
  c.set('wallet', p.sub)
  await next()
})

export const optionalUser = createMiddleware<{ Variables: { wallet: string | undefined } }>(async (c, next) => {
  const p = await readToken(c.req.header('authorization'))
  c.set('wallet', p?.role === 'user' ? p.sub : undefined)
  await next()
})

export const requireAdmin = createMiddleware(async (c, next) => {
  const p = await readToken(c.req.header('authorization'))
  if (!p || p.role !== 'admin') fail(401, 'Admin sign-in required')
  await next()
})
