import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { api, type Built, type WalletData } from '@/lib/api'
import { amount as fmtAmount, money, short } from '@/lib/format'
import { formatNuban } from '@/lib/parse-bank'
import { useSession, walletErrorMessage } from '@/lib/session'
import { Attribution, Button, Card, Header, Notice, Row, Screen, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

type Params = { recipient?: string; usdcAmount?: string; amount?: string; currency?: string; references?: string; label?: string; message?: string; kind?: 'pay' | 'split' | 'bank'; billId?: string; bankName?: string; accountNumber?: string; accountName?: string }

export default function PayScreen() {
  const p = useLocalSearchParams<Params>()
  const { user, signTransaction } = useSession()
  const kind = p.kind ?? 'pay'
  const currency = p.currency ?? user?.currency ?? 'NGN'
  const [typed, setTyped] = useState(p.amount ?? '')
  const localAmount = p.usdcAmount ? null : Number(typed) || null
  const ready = kind === 'split' || !!p.usdcAmount || !!localAmount
  const bank = kind === 'bank' && p.accountNumber ? { bankName: p.bankName ?? '', accountNumber: p.accountNumber, accountName: p.accountName || undefined } : null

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
          ...(kind === 'split' ? { billId: p.billId } : kind === 'bank' ? { bank } : { recipient: p.recipient }),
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
  }, [mint, ready, kind, p.billId, p.recipient, p.usdcAmount, p.references, p.label, p.message, localAmount, currency, p.bankName, p.accountNumber, p.accountName])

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

  const title = kind === 'split' ? 'Pay your' : kind === 'bank' ? 'Pay by' : 'Confirm'
  const accent = kind === 'split' ? 'share' : kind === 'bank' ? 'transfer' : 'payment'
  const shop = p.label || (kind === 'split' ? 'Split' : 'Solana Pay')
  return (
    <Screen scroll>
      <Header title={title} accent={accent} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={kind === 'bank' ? 'business' : 'storefront'} size={22} color={c.orange} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="label" style={{ fontSize: 16 }}>
            {shop}
          </T>
          <T v="small">{kind === 'split' ? 'To the friend who paid' : kind === 'bank' ? `${p.bankName} · ${formatNuban(p.accountNumber ?? '')}` : `Solana Pay · ${short(p.recipient)}`}</T>
        </View>
      </View>

      {!p.usdcAmount && kind === 'pay' ? (
        <View style={{ gap: 6 }}>
          <T v="small">Price ({currency})</T>
          <TextInput
            accessibilityLabel="Price"
            keyboardType="decimal-pad"
            value={typed}
            onChangeText={setTyped}
            placeholder="Type the price"
            placeholderTextColor={c.faint}
            style={{ height: 56, borderRadius: 18, backgroundColor: c.card, paddingHorizontal: 18, fontFamily: f.semi, fontSize: 22, color: c.ink }}
          />
        </View>
      ) : null}

      <Card style={{ padding: 18, gap: 4 }}>
        <T v="small">You pay</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {built ? <TokenLogo symbol={built.paySymbol} size={32} /> : null}
          <Text style={{ fontFamily: f.semi, fontSize: 34, letterSpacing: -1.5, color: c.ink }}>{built ? fmtAmount(built.payAmount) : '—'}</Text>
          <Serif size={26}>{built?.paySymbol ?? ''}</Serif>
        </View>
        <View style={{ height: 1, backgroundColor: c.border, marginVertical: 14 }} />
        <View style={{ position: 'absolute', alignSelf: 'center', top: 82, width: 40, height: 40, borderRadius: 20, backgroundColor: c.orange, borderWidth: 4, borderColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-down" size={16} color={c.ink} />
        </View>
        <T v="small">{kind === 'split' ? 'Your friend receives' : kind === 'bank' ? 'Shop receives in their bank' : 'Shop receives'}</T>
        {kind === 'bank' ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text style={{ fontFamily: f.semi, fontSize: 34, letterSpacing: -1.5, color: c.ink }}>{money(localAmount ?? 0, 'NGN')}</Text>
            <T v="small">{built ? `from ${built.usdcAmount.toFixed(2)} USDC` : 'a normal transfer'}</T>
          </View>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <TokenLogo symbol="USDC" size={32} />
              <Text style={{ fontFamily: f.semi, fontSize: 34, letterSpacing: -1.5, color: c.ink }}>{built ? built.usdcAmount.toFixed(2) : building ? '…' : '—'}</Text>
              <Serif size={26}>USDC</Serif>
            </View>
            {localAmount ? <T v="small">{money(localAmount, currency)}</T> : null}
          </>
        )}
      </Card>

      <View style={{ gap: 8 }}>
        <T v="small">Pay with</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {tokens.map((t) => {
            const on = t.mint === mint
            return (
              <Pressable key={t.mint} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setMint(t.mint)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14, height: 48, borderRadius: 999, borderWidth: on ? 2 : 1, borderColor: on ? c.ink : c.border, backgroundColor: on ? c.card : '#fff' }}>
                <TokenLogo symbol={t.symbol} size={34} />
                <View>
                  <Text style={{ fontFamily: f.semi, fontSize: 14, color: c.ink }}>{t.symbol}</Text>
                  <Text style={{ fontFamily: f.regular, fontSize: 11, color: c.muted }}>{fmtAmount(t.amount)}</Text>
                </View>
              </Pressable>
            )
          })}
          {wallet.data && !tokens.length ? <T v="small">No tokens with a balance yet.</T> : null}
        </ScrollView>
      </View>

      {built ? (
        <View>
          <Row label="Route" value={built.route ?? 'USDC transfer'} />
          {kind === 'bank' ? <Row label="Naira payout" value="Money Moves" /> : null}
          {built.priceImpact != null && built.priceImpact > 0 ? <Row label="Price impact" value={`${built.priceImpact.toFixed(2)}%`} mono /> : null}
          <Row label="Worth It fee" value={built.feeWaived ? '₦0 · Genesis' : built.feeUsdc ? `${built.feeUsdc.toFixed(2)} USDC` : 'Free'} color={built.feeWaived || !built.feeUsdc ? c.ok : undefined} />
          <Row label="Network fee" value="Gasless" color={c.ok} last />
        </View>
      ) : null}
      {built?.solBufferNote ? <T v="small">{built.solBufferNote}</T> : null}
      {error ? <Notice text={error} tone="error" /> : null}

      <View style={{ marginTop: 'auto', gap: 10 }}>
        <Button title="Approve in your wallet" icon="phone-portrait-outline" onPress={approve} loading={paying} disabled={!built || building} />
        <Attribution extra="opens your wallet · Mobile Wallet Adapter" />
      </View>
    </Screen>
  )
}
