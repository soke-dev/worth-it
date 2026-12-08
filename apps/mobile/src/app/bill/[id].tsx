import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, Share, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { api, type Bill } from '@/lib/api'
import { API_URL } from '@/lib/config'
import { money, short } from '@/lib/format'
import { Button, Header, Kicker, Loading, Mono, Notice, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useQuery({ queryKey: ['bill', id], queryFn: () => api<Bill>(`/bills/${id}`), refetchInterval: 4000 })
  const [error, setError] = useState<string | null>(null)
  const bill = q.data
  if (q.isLoading) return <Loading />
  if (!bill) return <Notice text={(q.error as Error)?.message ?? 'Bill not found'} tone="error" />

  // A web link: chat apps only make http(s) tappable. It opens the bill in Worth It (the scanner reads it too).
  const link = `${API_URL}/bill/${bill.id}`
  const mine = bill.lines.filter((l) => l.mine && !l.paid)
  const myShare = mine.reduce((s, l) => s + l.amount, 0)
  const myTotal = myShare + (bill.subtotal > 0 ? (bill.tax * myShare) / bill.subtotal : 0)
  const paidBack = bill.lines.filter((l) => l.paid && l.claimedBy !== bill.payer).reduce((s, l) => s + l.amount, 0)
  // What friends owe you: everything except the items you marked as yours.
  const owedBack = bill.subtotal - bill.lines.filter((l) => l.claimedBy === bill.payer).reduce((s, l) => s + l.amount, 0)

  async function toggle(lineId: string, release: boolean) {
    setError(null)
    try {
      await api(`/bills/${bill!.id}/claim`, { body: { lineIds: [lineId], release } })
      await q.refetch()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <Screen scroll>
      <Header title={bill.isPayer ? 'Split the' : 'Your'} accent={bill.isPayer ? 'bill' : 'share'} subtitle={`${bill.merchant ?? 'Bill'} · ${money(bill.total, bill.currency)}`} />

      {bill.isPayer ? (
        <View style={{ alignItems: 'center', gap: 12, padding: 20, backgroundColor: c.card, borderRadius: 24 }}>
          <QRCode value={link} size={180} color={c.ink} backgroundColor="#fff" />
          <T v="small" style={{ textAlign: 'center' }}>
            Tap your own items first. Then friends scan this or open the link, tap what they had, and pay in any token. You get USDC.
          </T>
          <Button title="Share link" kind="outline" icon="share-social-outline" style={{ alignSelf: 'stretch' }} onPress={() => Share.share({ message: `Split the bill${bill.merchant ? ` at ${bill.merchant}` : ''}: tap what you had and pay your share in Worth It.\n${link}` })} />
          <Mono size={12} color={c.muted}>
            PAID BACK {money(paidBack, bill.currency)} OF {money(owedBack, bill.currency)}
          </Mono>
        </View>
      ) : (
        <T v="small">Tap the items you had. Then pay {short(bill.payer)} in any token; they receive USDC and Worth It pays the network fee.</T>
      )}

      <View style={{ backgroundColor: c.card, padding: 16, borderRadius: 24 }}>
        {bill.lines.map((l) => {
          const free = !l.claimedBy
          // You paid the whole bill, so your own items need no payment: tapping marks them as yours.
          const canTap = bill.isPayer ? free || l.mine : !l.paid && (free || l.mine)
          const who = l.paid ? (l.claimedBy === bill.payer ? (bill.isPayer ? 'You · already paid' : 'Payer') : `Paid · ${short(l.claimedBy)}`) : l.mine ? 'You' : l.claimedBy ? `Claimed · ${short(l.claimedBy)}` : bill.isPayer ? 'Tap if you had it' : 'Tap to claim'
          return (
            <Pressable
              key={l.id}
              disabled={!canTap}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: l.mine, disabled: !canTap }}
              onPress={() => toggle(l.id, l.mine)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.line2 }}
            >
              <View style={{ flex: 1 }}>
                <Mono size={13}>{l.name.toUpperCase()}</Mono>
                <Text style={{ fontFamily: f.regular, fontSize: 12, color: l.paid ? c.ok : l.mine ? c.ink : c.muted }}>{who}</Text>
              </View>
              <Mono size={13} weight="semi">
                {money(l.amount, bill.currency)}
              </Mono>
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: l.mine ? c.orange : l.paid ? c.ink : '#fff', borderWidth: l.mine || l.paid ? 0 : 1, borderColor: c.border }}>
                <Text style={{ fontFamily: f.bold, fontSize: 11, color: l.paid ? '#fff' : c.ink }}>{l.paid ? '✓' : l.mine ? 'ME' : '+'}</Text>
              </View>
            </Pressable>
          )
        })}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}>
          <Mono size={12} color={c.muted}>
            VAT · SHARED
          </Mono>
          <Mono size={12} color={c.muted}>
            {money(bill.tax, bill.currency)}
          </Mono>
        </View>
      </View>
      {error ? <Notice text={error} tone="error" /> : null}

      {!bill.isPayer ? (
        <View style={{ marginTop: 'auto', gap: 6 }}>
          <Kicker>You owe {money(myTotal, bill.currency)}</Kicker>
          <Button title={myTotal > 0 ? `Pay ${money(myTotal, bill.currency)}` : 'Tap what you had'} disabled={myTotal <= 0} icon="send-outline" onPress={() => router.push({ pathname: '/pay', params: { kind: 'split', billId: bill.id, label: bill.merchant ?? 'Split', amount: String(myTotal), currency: bill.currency } })} />
        </View>
      ) : null}
    </Screen>
  )
}
