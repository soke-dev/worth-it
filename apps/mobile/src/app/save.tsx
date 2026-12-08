import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, Switch, Text, TextInput, View } from 'react-native'
import { api, type Built, type Goal, type WalletData } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { useSession, walletErrorMessage } from '@/lib/session'
import { Button, Card, Header, Kicker, Mono, Notice, Screen, T, Ticks, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

export default function SaveScreen() {
  const p = useLocalSearchParams<{ amount?: string; currency?: string; name?: string; goalId?: string }>()
  const { user, signTransaction } = useSession()
  const goals = useQuery({ queryKey: ['goals'], queryFn: () => api<Goal[]>('/goals'), enabled: !!p.goalId })
  const existing = goals.data?.find((g) => g.id === p.goalId)
  const currency = existing?.currency ?? p.currency ?? user?.currency ?? 'NGN'
  const price = existing?.price ?? Number(p.amount ?? 0)
  const savedSoFar = existing?.savedFiat ?? 0

  const [name, setName] = useState(existing?.name ?? p.name ?? '')
  const [put, setPut] = useState(Math.round(price * 0.1))
  const [schedule, setSchedule] = useState<'none' | 'weekly' | 'monthly'>('weekly')
  const [alert, setAlert] = useState(true)
  const wallet = useQuery({ queryKey: ['wallet', currency], queryFn: () => api<WalletData>(`/wallet?currency=${currency}`) })
  const usable = (wallet.data?.tokens ?? []).filter((t) => t.status === 'offered' && t.amount > 0 && t.valueFiat)
  const [mint, setMint] = useState<string | null>(null)
  const chosen = usable.find((t) => t.mint === mint) ?? usable.find((t) => t.mint === USDC && (t.valueFiat ?? 0) >= put) ?? usable[0]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pct = price > 0 ? ((savedSoFar + put) / price) * 100 : 0
  const left = Math.max(0, price - savedSoFar - put)
  const weeks = put > 0 ? Math.ceil(left / put) : null
  const chips = [0.05, 0.1, 0.25, 0.5].map((x) => Math.max(1, Math.round((price * x) / 100) * 100))

  async function confirm() {
    if (!chosen) return setError('No token with a balance to save from.')
    if (!name.trim()) return setError('Give the goal a name')
    setBusy(true)
    setError(null)
    try {
      const goalId = existing?.id ?? (await api<{ id: string }>('/goals', { body: { name: name.trim(), price, currency, schedule, alert } })).id
      if (put > 0) {
        const b = await api<Built>('/pay/build', { body: { kind: 'save', goalId, payMint: chosen.mint, amount: put, currency } })
        if (b.transaction) {
          const signed = await signTransaction(b.transaction)
          const res = await api<{ status: string }>('/pay/submit', { body: { paymentId: b.paymentId, signedTransaction: signed } })
          if (res.status !== 'confirmed') throw new Error('The network did not confirm this. Nothing was taken; try again.')
        }
        return router.replace({ pathname: '/paid', params: { id: b.paymentId } })
      }
      router.replace('/goals')
    } catch (e) {
      setError(walletErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen scroll>
      <Header title="Save for" accent="it" />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            {existing ? (
              <T v="label" style={{ fontSize: 15 }}>
                {existing.name}
              </T>
            ) : (
              <TextInput accessibilityLabel="Goal name" value={name} onChangeText={setName} placeholder="What is it? e.g. Headphones" placeholderTextColor={c.faint} style={{ fontFamily: f.semi, fontSize: 15, color: c.ink, padding: 0 }} />
            )}
            <Mono size={12} color={c.muted}>
              GOAL {money(price, currency)}
            </Mono>
          </View>
          <Mono size={28} weight="semi">
            {Math.min(100, Math.round(pct))}%
          </Mono>
        </View>
        <Ticks pct={pct} height={26} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Kicker>After this save</Kicker>
          <Kicker>{money(left, currency)} to go</Kicker>
        </View>
      </Card>

      <View style={{ gap: 8 }}>
        <T v="label">Put aside now</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 64, paddingHorizontal: 4, borderBottomWidth: 2, borderBottomColor: c.ink, gap: 10 }}>
          <TextInput
            accessibilityLabel="Amount to put aside"
            keyboardType="decimal-pad"
            value={String(put)}
            onChangeText={(v) => setPut(Number(v.replace(/[^\d.]/g, '')) || 0)}
            style={{ flex: 1, fontFamily: f.semi, fontSize: 40, letterSpacing: -1.8, color: c.ink }}
          />
          <Mono size={12} color={c.muted}>
            {currency}
          </Mono>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {chips.map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === put }} onPress={() => setPut(v)} style={{ flex: 1, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: v === put ? c.ink : c.border, backgroundColor: v === put ? c.ink : '#fff' }}>
              <Mono size={12} weight="semi" color={v === put ? '#fff' : c.ink}>
                {money(v, currency).replace(/,000$/, 'k')}
              </Mono>
            </Pressable>
          ))}
        </View>
      </View>

      <Card style={{ paddingVertical: 4, gap: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
          <T v="small">Paid from</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {usable.slice(0, 4).map((t) => (
              <Pressable key={t.mint} onPress={() => setMint(t.mint)} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 3, paddingRight: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: chosen?.mint === t.mint ? c.ink : '#fff' }}>
                <TokenLogo symbol={t.symbol} size={20} />
                <Text style={{ fontFamily: f.semi, fontSize: 12, color: chosen?.mint === t.mint ? '#fff' : c.muted }}>{t.symbol}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        {!existing ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
            <T v="small">Repeat</T>
            <View style={{ flexDirection: 'row', gap: 4, padding: 3, borderRadius: 999, backgroundColor: '#fff' }}>
              {(['none', 'weekly', 'monthly'] as const).map((s) => (
                <Pressable key={s} onPress={() => setSchedule(s)} style={{ paddingHorizontal: 12, height: 30, justifyContent: 'center', borderRadius: 999, backgroundColor: schedule === s ? c.ink : 'transparent' }}>
                  <Text style={{ fontFamily: f.semi, fontSize: 12, color: schedule === s ? '#fff' : c.muted }}>{s === 'none' ? 'Once' : s[0].toUpperCase() + s.slice(1)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
          <T v="small" style={{ color: c.ink }}>
            Tell me when my wallet covers it
          </T>
          <Switch value={alert} onValueChange={setAlert} trackColor={{ true: c.ink }} thumbColor={c.orange} accessibilityLabel="Alert when covered" />
        </View>
      </Card>

      <View style={{ gap: 6 }}>
        <Kicker>If you keep this up</Kicker>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="small" style={{ color: c.ink }}>
            Reach the goal
          </T>
          <T v="label">{weeks != null && schedule !== 'none' ? `${weeks} ${schedule === 'weekly' ? 'weeks' : 'months'}` : '—'}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="small" style={{ color: c.ink }}>
            Where it sits
          </T>
          <T v="small">In your wallet, as USDC</T>
        </View>
        {chosen && chosen.mint !== USDC ? <T v="small">We swap {chosen.symbol} to USDC so the amount stops moving. Network fee paid by Worth It.</T> : null}
      </View>
      {error ? <Notice text={error} tone="error" /> : null}
      <Button title={put > 0 ? `Put aside ${money(put, currency)}` : 'Create goal'} icon="wallet-outline" onPress={confirm} loading={busy} style={{ marginTop: 'auto' }} />
      {chosen && put > 0 && (chosen.valueFiat ?? 0) < put ? <T v="small">You have {fmtAmount(chosen.amount)} {chosen.symbol}, about {money(chosen.valueFiat ?? 0, currency)}.</T> : null}
    </Screen>
  )
}
