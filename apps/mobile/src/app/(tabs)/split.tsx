import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type BillSummary } from '@/lib/api'
import { money } from '@/lib/format'
import { Button, Mono, Notice, Serif, T } from '@/ui/kit'
import { c } from '@/ui/theme'

export default function SplitScreen() {
  const q = useQuery({ queryKey: ['bills'], queryFn: () => api<BillSummary[]>('/bills') })
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 130, gap: 14 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <View style={{ gap: 4 }}>
          <T v="h1">
            Split the <Serif size={38}>bill</Serif>
          </T>
          <T v="small" style={{ fontSize: 14 }}>Friends pay in any token. You get USDC. Gasless.</T>
        </View>
        <Button title="Scan a receipt" icon="camera-outline" onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'receipt' } })} />
        <Button title="Join a friend's bill" kind="outline" icon="qr-code-outline" onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'qr' } })} />
        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        {q.data?.length ? (
          <View style={{ backgroundColor: c.card, borderRadius: 24, overflow: 'hidden' }}>
            {q.data.map((b, i) => (
              <Pressable key={b.id} accessibilityRole="button" onPress={() => router.push(`/bill/${b.id}`)} style={{ padding: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="label" style={{ fontSize: 15 }}>
                    {b.merchant ?? 'Bill'}
                  </T>
                  <Mono weight="semi">{money(b.total, b.currency)}</Mono>
                </View>
                <T v="small">
                  {b.isPayer ? `You paid · ${b.paid_lines} of ${b.lines} lines paid back` : 'You joined'} · {new Date(b.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </T>
              </Pressable>
            ))}
          </View>
        ) : q.data ? (
          <T v="small">Paid for the table? Scan the receipt, show your code, and everyone claims what they had.</T>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}
