import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { api, type Built, type WalletData } from '@/lib/api'
import { amount as fmtAmount, money, short } from '@/lib/format'
import { useSession, walletErrorMessage } from '@/lib/session'
import { Attribution, Button, Card, Header, Kicker, Mono, Notice, Row, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

type Params = { recipient?: string; usdcAmount?: string; amount?: string; currency?: string; references?: string; label?: string; message?: string; kind?: 'pay' | 'split'; billId?: string }

export default function PayScreen() {
  const p = useLocalSearchParams<Params>()
  const { user, signTransaction } = useSession()
  const kind = p.kind ?? 'pay'
  const currency = p.currency ?? user?.currency ?? 'NGN'
  const [typed, setTyped] = useState(p.amount ?? '')
  const localAmount = p.usdcAmount ? null : Number(typed) || null
  const ready = kind === 'split' || !!p.usdcAmount || !!localAmount

  const wallet = useQuery({ queryKey: ['wallet', currency], queryFn: () => api<WalletData>(`/wallet?currency=${currency}`) })
  const tokens = (wallet.data?.tokens ?? []).filter((t) => t.status === 'offered' && t.amount > 0)
  const [mint, setMint] = useState<string | null>(null)
  useEffect(() => {
    if (!mint && tokens.length) setMint(tokens[0].mint)
  }, [tokens, mint])

  const [built, setBuilt] = useState<Built | null>(null)
  const builtAt = useRef(0)
  const [building, setBuilding] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const build = useCallback(async () => {
    if (!mint || !ready) return null
    setBuilding(true)
    setError(null)
    try {
      const b = await api<Built>('/pay/build', {
        body: {
          kind,
          payMint: mint,
          ...(kind === 'split' ? { billId: p.billId } : { recipient: p.recipient }),
          ...(p.usdcAmount ? { usdcAmount: Number(p.usdcAmount) } : localAmount ? { amount: localAmount, currency } : {}),
          references: p.references ? p.references.split(',').filter(Boolean) : undefined,
          label: p.label || undefined,
          message: p.message || undefined,
        },
      })
      setBuilt(b)
      builtAt.current = Date.now()
      return b
    } catch (e) {
      setBuilt(null)
      setError((e as Error).message)
      return null
    } finally {
      setBuilding(false)
    }
  }, [mint, ready, kind, p.billId, p.recipient, p.usdcAmount, p.references, p.label, p.message, localAmount, currency])

  useEffect(() => {
    const t = setTimeout(() => void build(), 350)
    return () => clearTimeout(t)
  }, [build])

  async function approve() {
    setPaying(true)
    setError(null)
    try {
      // A quote lives about a minute on chain; fetch a fresh one if this one is getting old.
      const b = built && Date.now() - builtAt.current < 40_000 ? built : await build()
      if (!b?.transaction) return
      const signed = await signTransaction(b.transaction)
      const res = await api<{ status: string; signature: string }>('/pay/submit', { body: { paymentId: b.paymentId, signedTransaction: signed } })
      if (res.status !== 'confirmed') throw new Error('The network did not confirm this payment. Nothing was taken; try again.')
      router.replace({ pathname: '/paid', params: { id: b.paymentId } })
    } catch (e) {
      setError(walletErrorMessage(e))
    } finally {
      setPaying(false)
    }
  }

  const title = kind === 'split' ? 'Pay your share' : 'Confirm payment'
  return (
    <Screen scroll>
      <Header title={title} right={<Chip />} />
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontFamily: f.bold, fontSize: 15 }}>{(p.label || 'Shop').slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <T v="label" style={{ fontSize: 15 }}>
              {p.label || (kind === 'split' ? 'Split' : 'Solana Pay')}
            </T>
            <Mono size={12} color={c.muted}>
              {kind === 'split' ? 'to the friend who paid' : `solana pay · ${short(p.recipient)}`}
            </Mono>
          </View>
        </View>
        {!p.usdcAmount && kind === 'pay' ? (
          <View style={{ gap: 6 }}>
            <Kicker>Price ({currency})</Kicker>
            <TextInput
              accessibilityLabel="Price"
              keyboardType="decimal-pad"
              value={typed}
              onChangeText={setTyped}
              placeholder="Type the price"
              placeholderTextColor={c.faint}
              style={{ height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: c.ink, paddingHorizontal: 14, fontFamily: f.monoSemi, fontSize: 22, color: c.ink }}
            />
          </View>
        ) : null}
        <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: c.line, paddingTop: 10, gap: 4 }}>
          <Kicker>You pay</Kicker>
          <Text style={{ fontFamily: f.monoSemi, fontSize: 34, letterSpacing: -1.6, color: c.ink }}>
            {built ? fmtAmount(built.payAmount) : '—'}
            <Text style={{ fontFamily: f.bold, fontSize: 18 }}> {built?.paySymbol ?? ''}</Text>
          </Text>
          <Mono size={12} color={c.muted}>
            {built ? `${kind === 'split' ? 'Friend' : 'Shop'} receives ${built.usdcAmount.toFixed(2)} USDC` : building ? 'Getting the best route…' : ' '}
            {localAmount ? ` · ${money(localAmount, currency)}` : ''}
          </Mono>
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        <Kicker>Pay with</Kicker>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {tokens.map((t) => {
            const on = t.mint === mint
            return (
              <Pressable key={t.mint} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setMint(t.mint)} style={{ paddingHorizontal: 14, height: 56, borderRadius: 12, justifyContent: 'center', borderWidth: on ? 2 : 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.cardAlt : '#fff' }}>
                <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{t.symbol}</Text>
                <Mono size={11} color={c.muted}>
                  {fmtAmount(t.amount)}
                </Mono>
              </Pressable>
            )
          })}
          {wallet.data && !tokens.length ? <T v="small">No tokens with a balance yet.</T> : null}
        </ScrollView>
      </View>

      {built ? (
        <Card style={{ paddingVertical: 4, gap: 0 }}>
          <Row label="Swap" value={built.route ?? 'USDC transfer'} />
          {built.priceImpact != null && built.priceImpact > 0 ? <Row label="Price impact · max slippage" value={`${built.priceImpact.toFixed(2)}% · 0.5%`} mono /> : null}
          <Row label="Worth It fee" value={built.feeWaived ? 'Free · Genesis holder' : built.feeUsdc ? `${built.feeUsdc.toFixed(2)} USDC` : 'Free'} color={built.feeWaived || !built.feeUsdc ? c.ok : undefined} />
          <Row label="Network fee" value="Paid by Worth It" color={c.ok} last />
        </Card>
      ) : null}
      {built?.solBufferNote ? <T v="small">{built.solBufferNote}</T> : null}
      {error ? <Notice text={error} tone="error" /> : null}

      <View style={{ marginTop: 'auto', gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark-outline" size={16} color={c.ok} style={{ marginTop: 1 }} />
          <T v="small" style={{ flex: 1, fontSize: 12 }}>
            Token safety and pool liquidity checked with CoinGecko data. Only this exact transaction gets our fee signature.
          </T>
        </View>
        <Button title="Approve in your wallet" icon="phone-portrait-outline" onPress={approve} loading={paying} disabled={!built || building} style={{ height: 56 }} />
        <Attribution extra="opens your wallet to sign · Mobile Wallet Adapter" />
      </View>
    </Screen>
  )
}

function Chip() {
  return (
    <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
      <Mono size={11} color={c.muted}>
        MAINNET
      </Mono>
    </View>
  )
}
