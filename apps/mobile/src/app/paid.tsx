import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { Linking, Text, View } from 'react-native'
import { api, type Payment } from '@/lib/api'
import { amount as fmtAmount, money, short } from '@/lib/format'
import { Button, Card, Loading, Notice, Row, Screen, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function PaidScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['payment', id], queryFn: () => api<Payment>(`/payments/${id}`) })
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
        {saved ? `Set aside for ${p.label ?? 'your goal'}` : `Paid ${p.label ?? 'with Solana Pay'}`}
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
