import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import * as Notifications from 'expo-notifications'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type Goal } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { Attribution, Bar, Button, Kicker, Mono, Notice, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function GoalsScreen() {
  const q = useQuery({ queryKey: ['goals'], queryFn: () => api<Goal[]>('/goals') })
  useFocusEffect(
    useCallback(() => {
      q.refetch()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => router.navigate('/goals'))
    return () => sub.remove()
  }, [])

  const goals = q.data ?? []
  const ready = goals.filter((g) => g.covers)
  const saving = goals.filter((g) => !g.covers)
  const setAside = goals.reduce((s, g) => s + g.savedUsdc, 0)

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ gap: 4 }}>
            <Kicker>Set aside · {setAside.toFixed(2)} USDC</Kicker>
            <T v="h1">Goals</T>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'price' } })} style={{ height: 40, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1.5, borderColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="add" size={18} color={c.ink} />
            <Text style={{ fontFamily: f.semi, fontSize: 14, color: c.ink }}>New</Text>
          </Pressable>
        </View>

        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        {q.data && !goals.length ? (
          <View style={{ padding: 20, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: '#fff', gap: 10 }}>
            <T v="label" style={{ fontSize: 16 }}>
              No goals yet
            </T>
            <T v="small">Scan a price tag, then tap "Save for it". We'll tell you the moment your wallet covers it.</T>
            <Button title="Scan a price tag" icon="scan-outline" onPress={() => router.navigate('/scan')} />
          </View>
        ) : null}

        {ready.map((g) => (
          <View key={g.id} style={{ backgroundColor: '#fff', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: c.line }}>
            <View style={{ height: 6, backgroundColor: c.orange }} />
            <View style={{ padding: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T v="label" style={{ fontSize: 16 }}>
                  {g.name}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: c.okBg }}>
                  <Ionicons name="checkmark" size={12} color="#17452A" />
                  <Text style={{ fontFamily: f.semi, fontSize: 12, color: '#17452A' }}>Wallet covers it</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Mono size={26} weight="semi">
                  {money(g.price, g.currency)}
                </Mono>
                {g.best ? (
                  <Mono size={13} color={c.muted}>
                    = {fmtAmount(g.best.needed)} {g.best.symbol} today
                  </Mono>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button title="Pay now" style={{ flex: 1, height: 44 }} onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'qr', amount: String(g.price), currency: g.currency, label: g.name } })} />
                <Button title="Keep saving" kind="outline" style={{ height: 44 }} onPress={() => router.push({ pathname: '/save', params: { goalId: g.id } })} />
              </View>
            </View>
          </View>
        ))}

        {saving.length ? (
          <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
            {saving.map((g, i) => (
              <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/save', params: { goalId: g.id } })} style={{ padding: 14, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="label" style={{ fontSize: 15 }}>
                    {g.name}
                  </T>
                  <Mono weight="semi">{Math.round(g.pct)}%</Mono>
                </View>
                <Bar pct={g.pct} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Mono size={12} color={c.muted}>
                    {money(g.price, g.currency)}
                    {g.best ? ` · ${fmtAmount(g.best.needed)} ${g.best.symbol}` : ''}
                  </Mono>
                  <Text style={{ fontFamily: f.regular, fontSize: 12, color: c.muted }}>Wallet at {Math.round(g.walletPct)}%</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
        {goals.length ? <Attribution extra="today's prices" /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}
