import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import type { PaymentSummary } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { c, f } from '@/ui/theme'

export const KIND: Record<PaymentSummary['kind'], { icon: keyof typeof Ionicons.glyphMap; name: string }> = {
  pay: { icon: 'storefront-outline', name: 'Paid a shop' },
  bank: { icon: 'business-outline', name: 'Paid by transfer' },
  split: { icon: 'people-outline', name: 'Split share' },
  save: { icon: 'disc-outline', name: 'Saved for a goal' },
}

/** Where a payment stands, in words; null when it simply went through. */
export function paymentState(p: PaymentSummary) {
  if (p.status === 'failed' || p.status === 'expired') return 'Failed · nothing was taken'
  if (p.status === 'sent') return 'Confirming…'
  if (p.payout_status === 'pending' || p.payout_status === 'waiting') return 'Naira on its way'
  if (p.payout_status === 'sent') return 'Naira sent'
  if (p.payout_status === 'failed') return 'Naira payout failed'
  return null
}

/** One payment: what it was, what it cost in tokens, and where it stands (naira payouts included). */
export function ActivityRow({ p, first }: { p: PaymentSummary; first: boolean }) {
  const k = KIND[p.kind] ?? KIND.pay
  const state = paymentState(p)
  const failed = p.status === 'failed' || p.status === 'expired'
  const time = new Date(p.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const paid = p.pay_amount ? `${fmtAmount(Number(p.pay_amount))} ${p.pay_symbol}` : p.pay_symbol
  const local = p.local_amount && p.currency ? money(Number(p.local_amount), p.currency) : `${Number(p.usdc_amount).toFixed(2)} USDC`
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.label ?? k.name}, ${local}, ${state ?? 'confirmed'}`}
      disabled={failed}
      onPress={() => router.push({ pathname: '/paid', params: { id: p.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line2, opacity: failed ? 0.55 : pressed ? 0.7 : 1 })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={k.icon} size={19} color={c.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>
          {p.label ?? k.name}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: f.regular, fontSize: 12, color: state && !failed && state !== 'Naira sent' ? c.orangeInk : c.muted }}>
          {state ?? `${time} · ${paid}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{local}</Text>
        <Text style={{ fontFamily: f.regular, fontSize: 12, color: c.muted }}>{state ? time : `${Number(p.usdc_amount).toFixed(2)} USDC`}</Text>
      </View>
    </Pressable>
  )
}
