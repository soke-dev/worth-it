import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js'
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token'
import nacl from 'tweetnacl'
import { config } from './config.js'
import { db } from './db.js'
import { fail } from './http.js'
import { quote, routeLabel, swapInstructions, type JupIx } from './jupiter.js'
import { accountsExist, connection, toPublicKey, USDC, WSOL } from './solana.js'
import { sponsor } from './sponsor.js'

const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const USDC_KEY = new PublicKey(USDC)
const ATA_RENT_LAMPORTS = 2_039_280

function toIx(ix: JupIx, payerOverride?: PublicKey): TransactionInstruction {
  const keys = ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable }))
  if (payerOverride && keys.length) keys[0] = { ...keys[0], pubkey: payerOverride }
  return new TransactionInstruction({ programId: new PublicKey(ix.programId), keys, data: Buffer.from(ix.data, 'base64') })
}

/** Jupiter's account setup creates token accounts paid by the user. We pay that rent instead, except for the
 * temporary wrapped-SOL account, which is closed in the same transaction and refunds the user. */
function isSponsorableAtaCreate(ix: JupIx) {
  if (ix.programId !== ASSOCIATED_TOKEN_PROGRAM_ID.toBase58()) return false
  const mint = ix.accounts[3]?.pubkey
  return mint !== WSOL
}

async function loadLookupTables(addresses: string[]) {
  if (!addresses.length) return []
  const infos = await connection.getMultipleAccountsInfo(addresses.map((a) => new PublicKey(a)))
  return infos.flatMap((info, i) =>
    info ? [new AddressLookupTableAccount({ key: new PublicKey(addresses[i]), state: AddressLookupTableAccount.deserialize(info.data) })] : [],
  )
}

export type BuildInput = {
  wallet: string
  payMint: string
  recipient: string
  usdcAtomic: bigint
  feeAtomic: bigint
  references?: string[]
  memo?: string
}

export async function buildSponsoredTx(input: BuildInput) {
  const payer = sponsor().publicKey
  const user = toPublicKey(input.wallet, 'wallet')
  const recipient = toPublicKey(input.recipient, 'recipient')
  const toSelf = recipient.equals(user)
  const userUsdc = getAssociatedTokenAddressSync(USDC_KEY, user, true)
  const recipientUsdc = getAssociatedTokenAddressSync(USDC_KEY, recipient, true)
  const feeOwner = input.feeAtomic > 0n && config.FEE_WALLET ? toPublicKey(config.FEE_WALLET, 'fee wallet') : null
  const feeUsdc = feeOwner ? getAssociatedTokenAddressSync(USDC_KEY, feeOwner, true) : null

  const swapping = input.payMint !== USDC
  const ixs: TransactionInstruction[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: swapping ? 600_000 : 120_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: config.PRIORITY_MICROLAMPORTS }),
    createAssociatedTokenAccountIdempotentInstruction(payer, userUsdc, user, USDC_KEY),
  ]
  let tables: AddressLookupTableAccount[] = []
  let payAtomic = input.usdcAtomic + input.feeAtomic
  let route = 'USDC transfer'
  let priceImpact = 0
  const totalOut = input.usdcAtomic + input.feeAtomic

  if (swapping) {
    const q = await quote({ inputMint: input.payMint, outputMint: USDC, amount: totalOut, swapMode: 'ExactOut', slippageBps: 50 })
    const si = await swapInstructions(q, user.toBase58())
    for (const s of si.setupInstructions) ixs.push(toIx(s, isSponsorableAtaCreate(s) ? payer : undefined))
    for (const o of si.otherInstructions ?? []) ixs.push(toIx(o))
    ixs.push(toIx(si.swapInstruction))
    if (si.cleanupInstruction) ixs.push(toIx(si.cleanupInstruction))
    tables = await loadLookupTables(si.addressLookupTableAddresses)
    payAtomic = BigInt(q.otherAmountThreshold)
    route = `${input.payMint === WSOL ? 'SOL' : 'Token'} → USDC · ${routeLabel(q)}`
    priceImpact = Number(q.priceImpactPct) * 100
  }

  if (!toSelf) {
    ixs.push(createAssociatedTokenAccountIdempotentInstruction(payer, recipientUsdc, recipient, USDC_KEY))
    const transfer = createTransferCheckedInstruction(userUsdc, USDC_KEY, recipientUsdc, user, input.usdcAtomic, 6)
    // Solana Pay: the shop finds this payment by its reference keys.
    for (const r of input.references ?? []) transfer.keys.push({ pubkey: toPublicKey(r, 'reference'), isSigner: false, isWritable: false })
    ixs.push(transfer)
  }
  if (feeOwner && feeUsdc) {
    ixs.push(createAssociatedTokenAccountIdempotentInstruction(payer, feeUsdc, feeOwner, USDC_KEY))
    ixs.push(createTransferCheckedInstruction(userUsdc, USDC_KEY, feeUsdc, user, input.feeAtomic, 6))
  }
  if (input.memo) ixs.push(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(input.memo.slice(0, 120)) }))

  const created = await accountsExist([userUsdc, recipientUsdc, ...(feeUsdc ? [feeUsdc] : [])])
  const newAccounts = created.filter((e, i) => !e && !(i === 1 && toSelf)).length
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed')
  const message = new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message(tables)
  const tx = new VersionedTransaction(message)
  if (tx.serialize().length > 1232) fail(422, 'This swap route is too large, try another token')

  const sim = await connection.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: false, commitment: 'confirmed' })
  if (sim.value.err) {
    const logs = sim.value.logs ?? []
    const insufficient = logs.some((l) => /insufficient (funds|lamports)/i.test(l))
    console.warn('simulation failed', JSON.stringify(sim.value.err), logs.slice(-6))
    fail(422, insufficient ? 'Not enough balance for this payment' : 'The payment would fail on chain, try another token')
  }
  const cu = sim.value.unitsConsumed ?? 200_000
  const sponsorLamports = 5000 * 2 + Math.ceil((cu * config.PRIORITY_MICROLAMPORTS) / 1e6) + newAccounts * ATA_RENT_LAMPORTS

  return {
    transaction: Buffer.from(tx.serialize()).toString('base64'),
    messageB64: Buffer.from(message.serialize()).toString('base64'),
    lastValidBlockHeight,
    payAtomic,
    route,
    priceImpact,
    sponsorLamports,
  }
}

export async function assertWithinLimits(wallet: string) {
  const [{ count }] = await db()`select count(*)::int as count from payments
    where wallet = ${wallet} and created_at > now() - interval '1 day' and status in ('sent', 'confirmed')`
  if (count >= config.SPONSOR_DAILY_TX_PER_WALLET) fail(429, 'Daily payment limit reached, try again tomorrow')
  const [{ lamports }] = await db()`select coalesce(sum(sponsor_lamports), 0)::bigint as lamports from payments
    where created_at > now() - interval '1 day' and status in ('sent', 'confirmed')`
  if (Number(lamports) >= config.SPONSOR_DAILY_LAMPORTS_CAP) fail(503, 'Payments are paused for today, try again later')
}

/** Co-signs and sends a transaction the user signed, only if it is byte-for-byte the one we built. */
export async function submitSigned(paymentId: string, wallet: string, signedB64: string) {
  const [row] = await db()`select * from payments where id = ${paymentId} and wallet = ${wallet}`
  if (!row) fail(404, 'Payment not found')
  // A repeat of a payment that already landed (e.g. the app retried after a dropped response) is a success, not an error.
  if (row.status === 'confirmed') return { status: 'confirmed' as const, signature: row.signature as string }
  if (row.status !== 'built') fail(409, `Payment is already ${row.status}`)

  let tx: VersionedTransaction
  try {
    tx = VersionedTransaction.deserialize(Buffer.from(signedB64, 'base64'))
  } catch {
    fail(400, 'Could not read the signed transaction')
  }
  const messageBytes = tx.message.serialize()
  if (Buffer.from(messageBytes).toString('base64') !== row.message_b64) {
    await db()`update payments set status = 'failed', error = 'wallet changed the transaction' where id = ${paymentId}`
    fail(422, 'Your wallet changed the transaction. Please try again or use another wallet.')
  }
  const user = new PublicKey(wallet)
  const signerKeys = tx.message.staticAccountKeys.slice(0, tx.message.header.numRequiredSignatures)
  const idx = signerKeys.findIndex((k) => k.equals(user))
  if (idx < 0 || !nacl.sign.detached.verify(messageBytes, tx.signatures[idx], user.toBytes())) fail(400, 'Missing or invalid wallet signature')

  const height = await connection.getBlockHeight('confirmed')
  if (height > Number(row.last_valid_block_height)) {
    await db()`update payments set status = 'expired' where id = ${paymentId}`
    fail(409, 'This quote expired, please try again')
  }

  tx.sign([sponsor()])
  let signature: string
  try {
    signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 3, preflightCommitment: 'confirmed' })
  } catch (e) {
    const msg = (e as Error).message
    await db()`update payments set status = 'failed', error = ${msg.slice(0, 500)} where id = ${paymentId}`
    fail(422, 'The network rejected this payment')
  }
  await db()`update payments set status = 'sent', signature = ${signature} where id = ${paymentId}`

  const result = await connection
    .confirmTransaction({ signature, blockhash: tx.message.recentBlockhash, lastValidBlockHeight: Number(row.last_valid_block_height) }, 'confirmed')
    .catch((e: Error) => ({ value: { err: e.message } }))
  if (result.value.err) {
    await db()`update payments set status = 'failed', error = ${JSON.stringify(result.value.err).slice(0, 500)} where id = ${paymentId}`
    return { status: 'failed' as const, signature }
  }
  await db()`update payments set status = 'confirmed', confirmed_at = now() where id = ${paymentId}`
  await afterConfirmed(paymentId)
  return { status: 'confirmed' as const, signature }
}

export async function afterConfirmed(paymentId: string) {
  const [p] = await db()`select * from payments where id = ${paymentId}`
  if (!p) return
  if (p.kind === 'save' && p.goal_id) {
    await db()`update goals set saved_usdc = saved_usdc + ${p.usdc_amount} where id = ${p.goal_id} and wallet = ${p.wallet}`
  }
  if (p.kind === 'split' && p.line_ids?.length) {
    await db()`update bill_lines set paid_payment_id = ${paymentId} where id = any(${p.line_ids}) and claimed_by = ${p.wallet}`
  }
  if (p.kind === 'bank') {
    // The USDC is in the settlement wallet: the shop is now owed its naira.
    await db()`update payouts set status = 'pending', updated_at = now() where payment_id = ${paymentId} and status = 'waiting'`
  }
}
