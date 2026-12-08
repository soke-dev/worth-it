import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { Linking, Text, View } from 'react-native'
import { api, type Payment, type Payout } from '@/lib/api'
import { amount as fmtAmount, money, short } from '@/lib/format'
import { formatNuban } from '@/lib/parse-bank'
import { Button, Card, Loading, Notice, Row, Screen, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function PaidScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({
    queryKey: ['payment', id],
    queryFn: () => api<Payment>(`/payments/${id}`),
    // A bank payout is sent after the payment confirms: keep checking until it lands.
    refetchInterval: (query) => (query.state.data?.payout && ['waiting', 'pending'].includes(query.state.data.payout.status) ? 5000 : false),
  })
  const p = q.data
  if (q.isLoading) return <Loading />
  if (!p) return <Notice text="Payment not found" tone="error" />
  const local = p.local_amount && p.currency ? money(Number(p.local_amount), p.currency) : `${Number(p.usdc_amount).toFixed(2)} USDC`
  const saved = p.kind === 'save'

  return (
    <Screen scroll style={{ alignItems: 'center' }}>
      <View style={{ marginTop: 50, width: 156, height: 156, borderRadius: 78, backgroundColor: '#FFF8F4', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: '#FFF1EA', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="checkmark" size={52} color={c.ink} accessibilityLabel={saved ? 'Saved' : 'Paid'} />
          </View>
        </View>
      </View>
      <T v="small" style={{ fontSize: 15, marginTop: 10 }}>
        {saved ? `Set aside for ${p.label ?? 'your goal'}` : p.payout ? `To ${p.label ?? p.payout.bank_name}, in naira` : `Paid ${p.label ?? 'with Solana Pay'}`}
      </T>
      <Text style={{ fontFamily: f.semi, fontSize: 50, letterSpacing: -2.6, color: c.ink }} adjustsFontSizeToFit numberOfLines={1}>
        {local}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        <TokenLogo symbol={p.pay_symbol} size={20} />
        <Text style={{ fontFamily: f.medium, fontSize: 15, color: c.ink }}>
          {p.pay_amount ? fmtAmount(Number(p.pay_amount)) : ''} {p.pay_symbol}
        </Text>
        <Serif size={18}>became</Serif>
        <TokenLogo symbol="USDC" size={20} />
        <Text style={{ fontFamily: f.medium, fontSize: 15, color: c.ink }}>{Number(p.usdc_amount).toFixed(2)} USDC</Text>
      </View>

      {p.payout ? <PayoutSteps payout={p.payout} usdc={Number(p.usdc_amount)} /> : null}

      <Card style={{ alignSelf: 'stretch', paddingVertical: 4, gap: 0 }}>
        <Row label="Status" value={p.status === 'confirmed' ? 'Confirmed' : p.status} />
        <Row label="Worth It fee" value={p.fee_waived ? '₦0 · Genesis' : `${Number(p.fee_usdc).toFixed(2)} USDC`} color={p.fee_waived ? c.ok : undefined} />
        <Row label="Network fee" value="Gasless" color={c.ok} last={!p.signature} />
        {p.signature ? (
          <Row
            label="Transaction"
            last
            value={
              <Text accessibilityRole="link" onPress={() => Linking.openURL(`https://solscan.io/tx/${p.signature}`)} style={{ fontFamily: f.mono, fontSize: 14, color: c.orangeInk }}>
                {short(p.signature)} ↗
              </Text>
            }
          />
        ) : null}
      </Card>

      <View style={{ marginTop: 'auto', alignSelf: 'stretch', flexDirection: 'row', gap: 10 }}>
        {p.kind === 'pay' ? <Button title="Split it" kind="outline" icon="receipt-outline" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/scan', params: { mode: 'receipt' } })} /> : null}
        <Button title="Done" icon="checkmark" style={{ flex: 1.3 }} onPress={() => router.replace(saved ? '/goals' : '/scan')} />
      </View>
    </Screen>
  )
}

/** Where the shop's naira is: paid on Solana, then the bank transfer through Money Moves. */
function PayoutSteps({ payout, usdc }: { payout: Payout; usdc: number }) {
  const sent = payout.status === 'sent'
  const failed = payout.status === 'failed'
  const to = `${payout.bank_name} ••${payout.account_number.slice(-4)}`
  const naira = money(Number(payout.amount_ngn), 'NGN')
  const steps = [
    { done: payout.status !== 'waiting', title: `You paid ${usdc.toFixed(2)} USDC`, sub: payout.status === 'waiting' ? 'Confirming on Solana…' : 'Confirmed on Solana' },
    {
      done: sent,
      title: sent ? `${naira} sent to ${to}` : failed ? 'The bank transfer failed' : `Sending ${naira} to ${to}`,
      sub: sent ? `Money Moves${payout.provider_ref ? ` · ${payout.provider_ref}` : ''}` : failed ? "We'll retry it. Your payment is safe." : `${formatNuban(payout.account_number)} · via Money Moves`,
    },
  ]
  return (
    <Card style={{ alignSelf: 'stretch', gap: 14 }}>
      {steps.map((s, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? c.ink : failed && i === 1 ? c.warnBg : '#fff', borderWidth: s.done ? 0 : 1, borderColor: c.border }}>
            <Ionicons name={s.done ? 'checkmark' : failed && i === 1 ? 'alert' : 'time-outline'} size={15} color={s.done ? '#fff' : c.ink} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="label">{s.title}</T>
            <T v="small">{s.sub}</T>
          </View>
        </View>
      ))}
    </Card>
  )
}
