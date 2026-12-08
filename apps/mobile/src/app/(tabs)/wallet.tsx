import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import { router, useFocusEffect } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import { useCallback, useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type PaymentSummary, type WalletData } from '@/lib/api'
import { CURRENCIES } from '@/lib/config'
import { amount as fmtAmount, money, short, signed } from '@/lib/format'
import { enablePush } from '@/lib/push'
import { useSession } from '@/lib/session'
import { Attribution, Card, Chip, Kicker, Notice, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

function SettingRow({ icon, label, right }: { icon: keyof typeof Ionicons.glyphMap; label: string; right: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={19} color={c.orange} />
      </View>
      <Text style={{ flex: 1, fontFamily: f.medium, fontSize: 15, color: c.ink }}>{label}</Text>
      {right}
    </View>
  )
}

export default function WalletScreen() {
  const { user, disconnect, refreshUser } = useSession()
  const currency = user?.currency ?? 'NGN'
  const q = useQuery({ queryKey: ['wallet', currency], queryFn: () => api<WalletData>(`/wallet?currency=${currency}`) })
  const history = useQuery({ queryKey: ['payments'], queryFn: () => api<PaymentSummary[]>('/payments') })
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [allActivity, setAllActivity] = useState(false)
  const refetchHistory = history.refetch
  useFocusEffect(
    useCallback(() => {
      void refetchHistory()
    }, [refetchHistory]),
  )
  if (!user) return null

  async function setCurrency(next: string) {
    await api('/me', { method: 'PATCH', body: { currency: next } })
    await refreshUser()
  }
  async function togglePush(on: boolean) {
    setNote(null)
    if (on) {
      const err = await enablePush()
      if (err) setNote(err)
    } else await api('/me', { method: 'PATCH', body: { pushEnabled: false } })
    await refreshUser()
  }
  const shown = (q.data?.tokens ?? []).filter((t) => t.amount > 0 || ['SOL', 'USDC', 'SKR'].includes(t.symbol))

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 130, gap: 14 }} refreshControl={<RefreshControl refreshing={q.isRefetching || history.isRefetching} onRefresh={() => void Promise.all([q.refetch(), history.refetch()])} />}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy wallet address"
            onPress={async () => {
              await Clipboard.setStringAsync(user.wallet)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            <T v="small">{copied ? 'Address copied' : `Wallet · ${short(user.wallet)} · tap to copy`}</T>
          </Pressable>
          <Text style={{ fontFamily: f.semi, fontSize: 44, letterSpacing: -2.2, color: c.ink }} adjustsFontSizeToFit numberOfLines={1}>
            {q.data ? money(q.data.total, q.data.currency) : '—'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {q.data ? <Chip label={`${signed(q.data.change24h, q.data.currency)} today`} tone={q.data.change24h >= 0 ? 'ok' : 'warn'} /> : null}
            <Chip label="Gasless" dot />
          </View>
        </View>

        {user.isGenesis ? (
          <View style={{ borderRadius: 24, backgroundColor: c.ink, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TokenLogo symbol="SKR" size={42} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: f.semi, fontSize: 15, color: '#fff' }}>
                Seeker Genesis <Serif size={18} style={{ color: '#fff' }}>holder</Serif>
              </Text>
              <Text style={{ fontFamily: f.regular, fontSize: 12, color: '#CFCBC0' }}>No Worth It fees on payments and splits</Text>
            </View>
          </View>
        ) : (
          <View style={{ borderRadius: 24, backgroundColor: c.card, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TokenLogo symbol="SKR" size={36} />
            <Text style={{ flex: 1, fontFamily: f.regular, fontSize: 13, lineHeight: 18, color: c.ink2 }}>Seeker owners with a Genesis Token pay no Worth It fees. We check each time you sign in.</Text>
          </View>
        )}

        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        <Card style={{ paddingVertical: 8, paddingHorizontal: 12, gap: 0 }}>
          {shown.map((t) => (
            <View key={t.mint} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 4, opacity: t.status === 'hidden' ? 0.5 : 1 }}>
              <TokenLogo symbol={t.symbol} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{t.symbol}</Text>
                <T v="small" style={{ fontSize: 12 }}>
                  {t.status === 'hidden' ? "Can't pay with this" : fmtAmount(t.amount)}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{t.valueFiat != null ? money(t.valueFiat, currency) : '—'}</Text>
                <Text style={{ fontFamily: f.regular, fontSize: 12, color: t.change24h == null ? c.muted : t.change24h >= 0 ? c.ok : c.warn }}>
                  {t.change24h == null ? '—' : `${t.change24h >= 0 ? '+' : '−'}${Math.abs(t.change24h).toFixed(1)}%`}
                </Text>
              </View>
            </View>
          ))}
          <View style={{ paddingVertical: 8 }}>
            <Attribution />
          </View>
        </Card>

        <View style={{ gap: 8 }}>
          <Kicker>Activity</Kicker>
          {history.error ? <Notice text={(history.error as Error).message} tone="error" /> : null}
          {history.data && !history.data.length ? <T v="small">No payments yet. Scan a price tag to pay, save or split.</T> : null}
          {history.data?.length ? (
            <Card style={{ paddingVertical: 4, paddingHorizontal: 12, gap: 0 }}>
              {(allActivity ? history.data : history.data.slice(0, 6)).map((p, i) => (
                <ActivityRow key={p.id} p={p} first={i === 0} />
              ))}
              {history.data.length > 6 ? (
                <Pressable accessibilityRole="button" onPress={() => setAllActivity((v) => !v)} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: c.line2 }}>
                  <Text style={{ fontFamily: f.semi, fontSize: 14, color: c.orangeInk }}>{allActivity ? 'Show less' : `Show all ${history.data.length}`}</Text>
                </Pressable>
              ) : null}
            </Card>
          ) : null}
        </View>

        <View>
          <SettingRow
            icon="cash-outline"
            label="Local currency"
            right={
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }} style={{ maxWidth: 190 }}>
                {CURRENCIES.map((cur) => (
                  <Pressable key={cur} onPress={() => setCurrency(cur)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: cur === currency ? c.ink : c.card }}>
                    <Text style={{ fontFamily: f.semi, fontSize: 12, color: cur === currency ? '#fff' : c.muted }}>{cur}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            }
          />
          <SettingRow icon="notifications-outline" label="Goal alerts" right={<Switch value={user.pushEnabled && user.hasPushToken} onValueChange={togglePush} trackColor={{ true: c.ink }} thumbColor={c.orange} accessibilityLabel="Goal alerts" />} />
          <SettingRow icon="open-outline" label="View on Solscan" right={<Pressable onPress={() => Linking.openURL(`https://solscan.io/account/${user.wallet}`)} hitSlop={8}><Ionicons name="chevron-forward" size={18} color={c.muted} /></Pressable>} />
          <SettingRow icon="log-out-outline" label="Disconnect" right={<Pressable onPress={disconnect} hitSlop={8}><Ionicons name="chevron-forward" size={18} color={c.muted} /></Pressable>} />
        </View>
        {note ? <Notice text={note} /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const KIND: Record<PaymentSummary['kind'], { icon: keyof typeof Ionicons.glyphMap; name: string }> = {
  pay: { icon: 'storefront-outline', name: 'Paid a shop' },
  bank: { icon: 'business-outline', name: 'Paid by transfer' },
  split: { icon: 'people-outline', name: 'Split share' },
  save: { icon: 'disc-outline', name: 'Saved for a goal' },
}

/** One payment: what it was, what it cost in tokens, and where it stands (naira payouts included). */
function ActivityRow({ p, first }: { p: PaymentSummary; first: boolean }) {
  const k = KIND[p.kind] ?? KIND.pay
  const failed = p.status === 'failed' || p.status === 'expired'
  const pending = p.status === 'sent'
  const state = failed
    ? 'Failed · nothing was taken'
    : pending
      ? 'Confirming…'
      : p.payout_status === 'pending' || p.payout_status === 'waiting'
        ? 'Naira on its way'
        : p.payout_status === 'sent'
          ? 'Naira sent'
          : p.payout_status === 'failed'
            ? 'Naira payout failed'
            : null
  const when = new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const paid = p.pay_amount ? `${fmtAmount(Number(p.pay_amount))} ${p.pay_symbol}` : p.pay_symbol
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.label ?? k.name}, ${p.local_amount && p.currency ? money(Number(p.local_amount), p.currency) : ''}, ${state ?? 'confirmed'}`}
      disabled={failed}
      onPress={() => router.push({ pathname: '/paid', params: { id: p.id } })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderTopColor: c.line2, opacity: failed ? 0.55 : 1 }}
    >
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={k.icon} size={18} color={c.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>
          {p.label ?? k.name}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: f.regular, fontSize: 12, color: state && !failed && state !== 'Naira sent' ? c.orangeInk : c.muted }}>
          {state ?? `${when} · ${paid}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{p.local_amount && p.currency ? money(Number(p.local_amount), p.currency) : `${Number(p.usdc_amount).toFixed(2)} USDC`}</Text>
        <Text style={{ fontFamily: f.regular, fontSize: 12, color: c.muted }}>{state ? when : `${Number(p.usdc_amount).toFixed(2)} USDC`}</Text>
      </View>
    </Pressable>
  )
}
