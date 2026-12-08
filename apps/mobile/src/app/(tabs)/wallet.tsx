import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type WalletData } from '@/lib/api'
import { CURRENCIES } from '@/lib/config'
import { amount as fmtAmount, money, short, signed } from '@/lib/format'
import { enablePush } from '@/lib/push'
import { useSession } from '@/lib/session'
import { Attribution, Button, Kicker, Mono, Notice, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function WalletScreen() {
  const { user, disconnect, refreshUser } = useSession()
  const currency = user?.currency ?? 'NGN'
  const q = useQuery({ queryKey: ['wallet', currency], queryFn: () => api<WalletData>(`/wallet?currency=${currency}`) })
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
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
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <View style={{ gap: 4 }}>
          <T v="small">Connected with Mobile Wallet Adapter</T>
          <Text style={{ fontFamily: f.monoSemi, fontSize: 34, letterSpacing: -1.7, color: c.ink }} adjustsFontSizeToFit numberOfLines={1}>
            {q.data ? money(q.data.total, q.data.currency) : '—'}
          </Text>
          {q.data ? (
            <Mono size={12} color={q.data.change24h >= 0 ? c.ok : c.warn}>
              {signed(q.data.change24h, q.data.currency)} TODAY
            </Mono>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: c.paper2 }}>
          <Mono size={12}>{short(user.wallet)}</Mono>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Pressable
              onPress={async () => {
                await Clipboard.setStringAsync(user.wallet)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              <Text style={{ fontFamily: f.semi, fontSize: 12, color: c.ink }}>{copied ? 'Copied' : 'Copy'}</Text>
            </Pressable>
            <Pressable onPress={() => Linking.openURL(`https://solscan.io/account/${user.wallet}`)}>
              <Text style={{ fontFamily: f.semi, fontSize: 12, color: c.ink }}>Explorer ↗</Text>
            </Pressable>
          </View>
        </View>

        {user.isGenesis ? (
          <View style={{ backgroundColor: c.ink, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="phone-portrait-outline" size={18} color={c.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: f.semi, fontSize: 14, color: '#fff' }}>Seeker Genesis Token found</Text>
              <Text style={{ fontFamily: f.regular, fontSize: 12, color: '#CFCBC0' }}>No Worth It fees on payments and splits</Text>
            </View>
            <Mono size={11} color="#E6E3DA">
              GENESIS
            </Mono>
          </View>
        ) : (
          <View style={{ padding: 12, borderRadius: 12, backgroundColor: c.peach }}>
            <Text style={{ fontFamily: f.medium, fontSize: 13, color: '#6E2405' }}>Seeker owners with a Genesis Token pay no Worth It fees. We check this wallet each time you sign in.</Text>
          </View>
        )}

        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
            <Kicker>Holding</Kicker>
            <Kicker>Value · 24h</Kicker>
          </View>
          {shown.map((t) => (
            <View key={t.mint} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line2, opacity: t.status === 'hidden' ? 0.55 : 1 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: f.semi, fontSize: 14, color: c.ink }}>
                  {t.symbol}
                  {t.status === 'hidden' ? <Text style={{ fontFamily: f.regular, fontSize: 12, color: c.warn }}> · can't pay with this</Text> : null}
                </Text>
                <Mono size={12} color={c.muted}>
                  {fmtAmount(t.amount)}
                </Mono>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Mono size={14}>{t.valueFiat != null ? money(t.valueFiat, currency) : '—'}</Mono>
                <Mono size={12} color={t.change24h == null ? c.muted : t.change24h >= 0 ? c.ok : c.warn}>
                  {t.change24h == null ? '—' : `${t.change24h >= 0 ? '+' : '−'}${Math.abs(t.change24h).toFixed(1)}%`}
                </Mono>
              </View>
            </View>
          ))}
          <View style={{ padding: 8 }}>
            <Attribution extra="prices and 24h change" />
          </View>
        </View>

        <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
            <T v="small" style={{ color: c.ink }}>
              Local currency
            </T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4 }} style={{ maxWidth: 220 }}>
              {CURRENCIES.map((cur) => (
                <Pressable key={cur} onPress={() => setCurrency(cur)} style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, backgroundColor: cur === currency ? c.ink : c.paper }}>
                  <Mono size={12} color={cur === currency ? '#fff' : c.muted}>
                    {cur}
                  </Mono>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 }}>
            <T v="small" style={{ color: c.ink }}>
              Alert me when my wallet covers a goal
            </T>
            <Switch value={user.pushEnabled && user.hasPushToken} onValueChange={togglePush} trackColor={{ true: c.ink }} accessibilityLabel="Goal alerts" />
          </View>
        </View>
        {note ? <Notice text={note} /> : null}
        <Button title="Disconnect" kind="ghost" onPress={disconnect} />
      </ScrollView>
    </SafeAreaView>
  )
}
