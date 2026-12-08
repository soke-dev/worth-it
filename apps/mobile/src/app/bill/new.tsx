import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { api } from '@/lib/api'
import { money } from '@/lib/format'
import type { ReceiptLine } from '@/lib/parse-price'
import { Button, Header, Kicker, Mono, Notice, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

export default function NewBillScreen() {
  const { data } = useLocalSearchParams<{ data: string }>()
  const parsed = useMemo(() => {
    try {
      return JSON.parse(data ?? '{}') as { lines?: ReceiptLine[]; tax?: number; merchant?: string | null; currency?: string }
    } catch {
      return {}
    }
  }, [data])
  const currency = parsed.currency ?? 'NGN'
  const [merchant, setMerchant] = useState(parsed.merchant ?? '')
  const [lines, setLines] = useState<{ name: string; amount: string }[]>((parsed.lines ?? []).map((l) => ({ name: l.name, amount: String(l.amount) })))
  const [tax, setTax] = useState(String(parsed.tax ?? 0))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const subtotal = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0)

  const update = (i: number, patch: Partial<{ name: string; amount: string }>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  async function create() {
    const clean = lines.map((l) => ({ name: l.name.trim(), amount: Number(l.amount) })).filter((l) => l.name && l.amount > 0)
    if (!clean.length) return setError('Add at least one item')
    setBusy(true)
    setError(null)
    try {
      const { id } = await api<{ id: string }>('/bills', { body: { merchant: merchant.trim() || undefined, currency, tax: Number(tax) || 0, people: 2, lines: clean } })
      router.replace(`/bill/${id}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const input = { fontFamily: f.mono, fontSize: 13, color: c.ink, paddingVertical: 6 }
  return (
    <Screen scroll>
      <Header title="Check the receipt" subtitle="Fix anything the camera misread" />
      <TextInput value={merchant} onChangeText={setMerchant} placeholder="Where? e.g. Bukka Hut, Lekki" placeholderTextColor={c.faint} style={{ height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: '#fff', paddingHorizontal: 14, fontFamily: f.semi, fontSize: 15, color: c.ink }} />
      <View style={{ backgroundColor: '#fff', padding: 14, borderRadius: 4, gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 6, borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: c.border }}>
          <Kicker>Item</Kicker>
          <Kicker>{currency}</Kicker>
        </View>
        {lines.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
            <TextInput accessibilityLabel={`Item ${i + 1} name`} value={l.name} onChangeText={(v) => update(i, { name: v })} style={[input, { flex: 1 }]} />
            <TextInput accessibilityLabel={`Item ${i + 1} price`} value={l.amount} keyboardType="decimal-pad" onChangeText={(v) => update(i, { amount: v })} style={[input, { width: 90, textAlign: 'right' }]} />
            <Pressable accessibilityLabel={`Remove item ${i + 1}`} hitSlop={8} onPress={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
              <Ionicons name="close" size={16} color={c.faint} />
            </Pressable>
          </View>
        ))}
        <Pressable onPress={() => setLines((ls) => [...ls, { name: '', amount: '' }])} style={{ paddingVertical: 10 }}>
          <T v="label" style={{ color: c.orangeInk }}>
            + Add an item
          </T>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Mono size={12} color={c.muted}>
            VAT / SERVICE, SHARED
          </Mono>
          <TextInput accessibilityLabel="Tax" value={tax} keyboardType="decimal-pad" onChangeText={setTax} style={[input, { width: 90, textAlign: 'right' }]} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 }}>
          <Mono weight="semi">TOTAL</Mono>
          <Mono weight="semi">{money(subtotal + (Number(tax) || 0), currency)}</Mono>
        </View>
      </View>
      <T v="small">Tax is shared in proportion to what each person had.</T>
      {error ? <Notice text={error} tone="error" /> : null}
      <Button title="Create split and show code" onPress={create} loading={busy} style={{ marginTop: 'auto', height: 56 }} />
    </Screen>
  )
}
