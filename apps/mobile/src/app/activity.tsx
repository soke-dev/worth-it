import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { api, type PaymentSummary } from '@/lib/api'
import { money } from '@/lib/format'
import { useSession } from '@/lib/session'
import { ActivityRow } from '@/ui/activity-row'
import { Header, Kicker, Loading, Notice, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

const FILTERS: { id: 'all' | PaymentSummary['kind']; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pay', label: 'Shops' },
  { id: 'bank', label: 'Transfers' },
  { id: 'split', label: 'Splits' },
  { id: 'save', label: 'Saves' },
]

function dayLabel(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Every payment, save and split share this wallet made through Worth It, newest first. */
export default function ActivityScreen() {
  const { user } = useSession()
  const q = useQuery({ queryKey: ['payments'], queryFn: () => api<PaymentSummary[]>('/payments'), refetchOnMount: 'always' })
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all')
  const currency = user?.currency ?? 'NGN'

  const rows = useMemo(() => (q.data ?? []).filter((p) => filter === 'all' || p.kind === filter), [q.data, filter])
  const days = useMemo(() => {
    const out: { label: string; items: PaymentSummary[] }[] = []
    for (const p of rows) {
      const label = dayLabel(p.created_at)
      if (out[out.length - 1]?.label !== label) out.push({ label, items: [] })
      out[out.length - 1].items.push(p)
    }
    return out
  }, [rows])
  // This month's spending in your currency: confirmed payments that left your wallet (saves stay in it).
  const spent = useMemo(() => {
    const now = new Date()
    return (q.data ?? [])
      .filter((p) => p.status === 'confirmed' && p.kind !== 'save' && p.currency === currency && new Date(p.created_at).getMonth() === now.getMonth() && new Date(p.created_at).getFullYear() === now.getFullYear())
      .reduce((s, p) => s + Number(p.local_amount ?? 0), 0)
  }, [q.data, currency])

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 10, paddingBottom: 40, gap: 14 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Header title="Your" accent="activity" subtitle={q.data ? `${money(spent, currency)} spent this month` : undefined} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {FILTERS.map((x) => {
            const on = x.id === filter
            return (
              <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setFilter(x.id)} style={{ height: 40, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? c.ink : c.card }}>
                <Text style={{ fontFamily: f.semi, fontSize: 14, color: on ? '#fff' : c.muted }}>{x.label}</Text>
              </Pressable>
            )
          })}
        </ScrollView>

        {q.isLoading ? <Loading /> : null}
        {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
        {q.data && !rows.length ? (
          <View style={{ padding: 24, borderRadius: 24, backgroundColor: c.card, gap: 6 }}>
            <T v="label">Nothing here yet</T>
            <T v="small">{filter === 'all' ? 'Scan a price tag to pay, save for it or split a bill. Every payment shows up here.' : 'No payments of this kind yet.'}</T>
          </View>
        ) : null}

        {days.map((d) => (
          <View key={d.label} style={{ gap: 6 }}>
            <Kicker>{d.label}</Kicker>
            <View style={{ backgroundColor: c.card, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 2 }}>
              {d.items.map((p, i) => (
                <ActivityRow key={p.id} p={p} first={i === 0} />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}
