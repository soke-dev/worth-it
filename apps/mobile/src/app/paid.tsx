import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { Linking, Text, View } from 'react-native'
import { api, type Payment } from '@/lib/api'
import { amount as fmtAmount, money, short } from '@/lib/format'
import { Button, Loading, Mono, Notice, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

function Line({ l, r, bold, muted }: { l: string; r: string; bold?: boolean; muted?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Mono size={bold ? 15 : 13} weight={bold ? 'semi' : 'regular'} color={muted ? c.muted : c.ink}>
        {l}
      </Mono>
      <Mono size={bold ? 15 : 13} weight={bold ? 'semi' : 'regular'} color={muted ? c.muted : c.ink} style={{ flexShrink: 1, textAlign: 'right' }}>
        {r}
      </Mono>
    </View>
  )
}

export default function PaidScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['payment', id], queryFn: () => api<Payment>(`/payments/${id}`) })
  const p = q.data
  if (q.isLoading) return <Loading />
  if (!p) return <Notice text="Payment not found" tone="error" />
  const when = new Date(p.confirmed_at ?? p.created_at)
  const local = p.local_amount && p.currency ? money(Number(p.local_amount), p.currency) : `${Number(p.usdc_amount).toFixed(2)} USDC`

  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="checkmark" size={18} color="#fff" />
        </View>
        <View>
          <T v="title">{p.kind === 'save' ? 'Set aside' : 'Paid'}</T>
          <T v="small">{p.status === 'confirmed' ? 'Confirmed on Solana' : p.status}</T>
        </View>
      </View>

      <View style={{ backgroundColor: '#fff', padding: 18, gap: 10, borderRadius: 4, elevation: 4 }}>
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={{ fontFamily: f.bold, fontSize: 16, color: c.ink }}>{(p.label ?? 'Solana Pay').toUpperCase()}</Text>
          <Mono size={11} color={c.muted}>
            {when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()} · {when.toLocaleTimeString('en-GB')}
          </Mono>
        </View>
        <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: c.border }} />
        <Line l="PRICE" r={local} />
        <Line l="YOU PAID" r={`${p.pay_amount ? fmtAmount(Number(p.pay_amount)) : ''} ${p.pay_symbol}`} muted />
        <Line l={p.kind === 'save' ? 'SET ASIDE' : 'THEY GOT'} r={`${Number(p.usdc_amount).toFixed(2)} USDC`} muted />
        <Line l="FEE" r={p.fee_waived ? '0.00 · GENESIS' : `${Number(p.fee_usdc).toFixed(2)} USDC`} muted />
        <Line l="NETWORK FEE" r="PAID BY WORTH IT" muted />
        <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: c.border }} />
        <Line l="TOTAL" r={local} bold />
        {p.route ? <Line l="ROUTE" r={p.route.toUpperCase()} muted /> : null}
        {p.signature ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Mono size={13} color={c.muted}>
              TX
            </Mono>
            <Text accessibilityRole="link" onPress={() => Linking.openURL(`https://solscan.io/tx/${p.signature}`)} style={{ fontFamily: f.mono, fontSize: 13, color: c.orangeInk }}>
              {short(p.signature)} ↗
            </Text>
          </View>
        ) : null}
        <View style={{ position: 'absolute', right: 16, top: 70, transform: [{ rotate: '-12deg' }], borderWidth: 2.5, borderColor: c.orange, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ fontFamily: f.monoSemi, fontSize: 18, letterSpacing: 2, color: '#D9480F' }}>{p.kind === 'save' ? 'SAVED' : 'PAID'}</Text>
        </View>
      </View>

      <View style={{ marginTop: 'auto', flexDirection: 'row', gap: 8 }}>
        {p.kind === 'pay' ? <Button title="Split it" kind="outline" style={{ flex: 1 }} onPress={() => router.replace({ pathname: '/scan', params: { mode: 'receipt' } })} /> : null}
        <Button title="Done" style={{ flex: 1 }} onPress={() => router.replace(p.kind === 'save' ? '/goals' : '/scan')} />
      </View>
    </Screen>
  )
}
