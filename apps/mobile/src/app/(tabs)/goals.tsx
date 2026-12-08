import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import * as Notifications from 'expo-notifications'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type Goal } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { Attribution, Bar, Button, Card, Notice, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

const ICON: [RegExp, keyof typeof Ionicons.glyphMap][] = [
  [/laptop|macbook|computer/i, 'laptop-outline'],
  [/rent|house|home|apartment/i, 'home-outline'],
  [/phone|iphone|samsung|pixel/i, 'phone-portrait-outline'],
  [/air ?pods|headphone|earbud|speaker/i, 'headset-outline'],
  [/school|fees|tuition/i, 'school-outline'],
  [/car|bike|travel|flight|ticket/i, 'airplane-outline'],
]
const iconFor = (name: string) => ICON.find(([re]) => re.test(name))?.[1] ?? 'pricetag-outline'

function GoalIcon({ name }: { name: string }) {
  return (
    <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={iconFor(name)} size={22} color={c.orange} />
    </View>
  )
}

export default function GoalsScreen() {
  const q = useQuery({ queryKey: ['goals'], queryFn: () => api<Goal[]>('/goals') })
  useFocusEffect(
    useCallback(() => {
      void q.refetch()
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
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 130, gap: 12 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: f.semi, fontSize: 34, letterSpacing: -1.6, color: c.ink }}>
            Your <Serif size={38}>goals</Serif>
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="New goal" onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'price' } })} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        </View>
        <T v="small" style={{ fontSize: 14, marginTop: -6 }}>
          {setAside.toFixed(2)} USDC set aside
        </T>

        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        {q.data && !goals.length ? (
          <Card style={{ padding: 22, gap: 12, alignItems: 'flex-start' }}>
            <GoalIcon name="" />
            <T v="label" style={{ fontSize: 17 }}>
              No goals yet
            </T>
            <T v="small">Scan a price tag, then tap "Save for it". We'll tell you the moment your wallet covers it.</T>
            <Button title="Scan a price tag" icon="scan-outline" style={{ alignSelf: 'stretch' }} onPress={() => router.navigate('/scan')} />
          </Card>
        ) : null}

        {ready.map((g) => (
          <View key={g.id} style={{ borderRadius: 24, backgroundColor: c.ink, padding: 18, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontFamily: f.semi, fontSize: 17, color: '#fff' }}>{g.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#6FD08F' }} />
                <Text style={{ fontFamily: f.semi, fontSize: 12, color: '#fff' }}>Wallet covers it</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={{ fontFamily: f.semi, fontSize: 30, letterSpacing: -1.3, color: '#fff' }}>{money(g.price, g.currency)}</Text>
              {g.best ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TokenLogo symbol={g.best.symbol} size={18} />
                  <Text style={{ fontFamily: f.regular, fontSize: 13, color: '#CFCBC0' }}>
                    {fmtAmount(g.best.needed)} {g.best.symbol} today
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Pay now" kind="light" style={{ flex: 1, height: 52 }} onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'qr', amount: String(g.price), currency: g.currency, label: g.name } })} />
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/save', params: { goalId: g.id } })} style={{ height: 52, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', justifyContent: 'center' }}>
                <Text style={{ fontFamily: f.semi, fontSize: 14, color: '#fff' }}>Keep saving</Text>
              </Pressable>
            </View>
          </View>
        ))}

        {saving.map((g) => (
          <Pressable key={g.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/save', params: { goalId: g.id } })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <GoalIcon name={g.name} />
              <View style={{ flex: 1, gap: 7 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="label" style={{ fontSize: 15 }}>
                    {g.name}
                  </T>
                  <Text style={{ fontFamily: f.semi, fontSize: 15, color: c.ink }}>{Math.round(g.pct)}%</Text>
                </View>
                <Bar pct={g.pct} track="#E6E3DA" />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="small" style={{ fontSize: 11 }}>
                    {money(g.price, g.currency)}
                    {g.best ? ` · ${fmtAmount(g.best.needed)} ${g.best.symbol}` : ''}
                  </T>
                  <T v="small" style={{ fontSize: 11 }}>
                    Wallet at {Math.round(g.walletPct)}%
                  </T>
                </View>
              </View>
            </Card>
          </Pressable>
        ))}
        {goals.length ? <Attribution extra="today's prices" /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}
