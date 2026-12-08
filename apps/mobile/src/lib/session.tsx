import { getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, loadToken, saveToken, setUnauthorizedHandler, type User } from './api'
import { fromBase64, toBase64 } from './b64'
import { API_URL } from './config'

const asciiOf = (b: Uint8Array) => String.fromCharCode(...b)
/** Decodes bytes that are really base64 text, when `looksEncoded` says they are not the raw value. */
function unwrapB64(b: Uint8Array, looksEncoded: (b: Uint8Array) => boolean) {
  if (!looksEncoded(b)) return b
  const text = asciiOf(b).trim()
  return /^[A-Za-z0-9+/]+={0,2}$/.test(text) ? fromBase64(text) : b
}

type Session = {
  ready: boolean
  user: User | null
  connecting: boolean
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  refreshUser: () => Promise<void>
  /** Asks the wallet to sign a transaction our server built, and returns it signed, base64-encoded. */
  signTransaction: (base64: string) => Promise<string>
}

const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const wallet = useMobileWallet()
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [connecting, setConnecting] = useState(false)

  const clear = useCallback(async () => {
    await saveToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => void clear())
    ;(async () => {
      try {
        if (await loadToken()) setUser(await api<User>('/me'))
      } catch {
        await clear()
      } finally {
        setReady(true)
      }
    })()
  }, [clear])

  const connect = useCallback(async () => {
    setConnecting(true)
    try {
      const { nonce, domain, issuedAt } = await api<{ nonce: string; domain: string; issuedAt: string }>('/auth/nonce', { method: 'POST' })
      const statement = 'Sign in to Worth It. This does not move any funds.'
      const expirationTime = new Date(Date.parse(issuedAt) + 5 * 60_000).toISOString()
      let proof: { address: string; signedMessage: Uint8Array; signature: Uint8Array }
      try {
        // One wallet prompt: authorize Worth It and sign the sign-in message together (Mobile Wallet Adapter).
        const out = await wallet.signIn({ domain, statement, uri: API_URL, version: '1', chainId: 'solana:mainnet', nonce, issuedAt, expirationTime })
        // MWA returns these as base64 text; @wallet-ui turns that text into bytes without decoding it.
        const signedMessage = unwrapB64(out.signedMessage, (b) => !asciiOf(b).includes(' wants you to sign in'))
        const signature = unwrapB64(out.signature, (b) => b.length !== 64)
        proof = { address: String(out.account.address), signedMessage, signature }
      } catch (e) {
        if (/cancel|declin|reject/i.test(String((e as Error)?.message ?? e))) throw e
        // Some wallets can't sign in during authorization: connect, then sign the same message on its own.
        const account = await wallet.connect()
        const address = String(account.address)
        const text = `${domain} wants you to sign in with your Solana account:\n${address}\n\n${statement}\n\nURI: ${API_URL}\nVersion: 1\nChain ID: mainnet\nNonce: ${nonce}\nIssued At: ${issuedAt}\nExpiration Time: ${expirationTime}`
        const message = new TextEncoder().encode(text)
        const signature = await wallet.signMessages(message)
        proof = { address, signedMessage: message, signature: signature.length === 64 ? signature : signature.slice(-64) }
      }
      const res = await api<{ token: string; user: User }>('/auth/verify', {
        body: { address: proof.address, signedMessage: toBase64(proof.signedMessage), signature: toBase64(proof.signature) },
      })
      await saveToken(res.token)
      setUser(res.user)
    } finally {
      setConnecting(false)
    }
  }, [wallet])

  const disconnect = useCallback(async () => {
    await wallet.disconnect().catch(() => {})
    await clear()
  }, [wallet, clear])

  const refreshUser = useCallback(async () => setUser(await api<User>('/me')), [])

  const signTransaction = useCallback(
    async (base64: string) => {
      const tx = getTransactionDecoder().decode(fromBase64(base64))
      const signed = await wallet.signTransactions(tx)
      if (wallet.account && user && String(wallet.account.address) !== user.wallet) {
        throw new Error('Your wallet app is on a different account. Disconnect and connect again.')
      }
      return toBase64(new Uint8Array(getTransactionEncoder().encode(signed)))
    },
    [wallet, user],
  )

  const value = useMemo(() => ({ ready, user, connecting, connect, disconnect, refreshUser, signTransaction }), [ready, user, connecting, connect, disconnect, refreshUser, signTransaction])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession outside SessionProvider')
  return s
}

export function walletErrorMessage(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  if (/cancel|declin|reject|CancellationException/i.test(m)) return 'You closed the wallet without approving.'
  if (/no wallet|not found|ActivityNotFound|ERROR_WALLET_NOT_FOUND/i.test(m)) return 'No Solana wallet app found. Install Seeker Wallet, Phantom or Solflare.'
  return m
}
