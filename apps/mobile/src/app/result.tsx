import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import { api, type Quote } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { Attribution, Bar, Button, Header, Kicker, Loading, Mono, Notice, Screen, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

function sparkPath(series: number[], w: number, h: number) {
  if (series.length < 2) return { d: '', end: { x: 0, y: 0 } }
  const min = Math.min(...series)
  const max = Math.max(...series)
  const span = max - min || 1
  const pts = series.map((v, i) => ({ x: (i / (series.length - 1)) * (w - 8) + 4, y: h - 6 - ((v - min) / span) * (h - 12) }))
  return { d: pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '), end: pts[pts.length - 1] }
}

export default function ResultScreen() {
  const { amount, currency, source, label } = useLocalSearchParams<{ amount: string; currency: string; source?: string; label?: string }>()
  const q = useQuery({
    queryKey: ['quote', amount, currency],
    queryFn: () => api<Quote>(`/quote?amount=${amount}&currency=${currency}${source ? `&source=${source}` : ''}`),
  })
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (q.data && !sel) setSel(q.data.tokens.find((t) => t.covers)?.mint ?? q.data.tokens[0]?.mint ?? null)
  }, [q.data, sel])

  const price = Number(amount)
  const tok = q.data?.tokens.find((t) => t.mint === sel)
  const spark = tok ? sparkPath(tok.series, 330, 76) : null
  const delta = tok?.lastMonth != null ? tok.needed - tok.lastMonth : null

  return (
    <Screen scroll>
      <Header title={label || 'What it costs you'} subtitle={`${money(price, currency)} · ${source === 'scan' ? 'read from tag' : 'entered'}`} />
      {q.isLoading ? <Loading label="Checking prices on CoinGecko…" /> : null}
      {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
      {q.data && tok ? (
        <>
          <View style={{ gap: 6 }}>
            <Kicker>It costs you</Kicker>
            <Text style={{ fontFamily: f.monoSemi, fontSize: 52, letterSpacing: -2.6, color: c.ink, lineHeight: 56 }} adjustsFontSizeToFit numberOfLines={1}>
              {fmtAmount(tok.needed)}
              <Text style={{ fontFamily: f.bold, fontSize: 24, letterSpacing: -0.5 }}> {tok.symbol}</Text>
            </Text>
            <Mono size={12} color={c.muted}>
              {money(price, currency)} · ${q.data.usd.toFixed(2)} · 1 {tok.symbol} = {money(tok.priceFiat, currency)}
            </Mono>
          </View>

          <View style={{ gap: 6 }}>
            <Bar pct={tok.needed > 0 ? (tok.held / tok.needed) * 100 : 0} color={tok.covers ? c.ink : c.orange} height={12} track={c.line} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: f.semi, fontSize: 13, color: tok.covers ? c.ok : c.warn }}>{tok.covers ? `Covered, ${fmtAmount(tok.held - tok.needed)} ${tok.symbol} left after` : `Short by ${fmtAmount(tok.short)} ${tok.symbol}`}</Text>
              <T v="small">
                you have {fmtAmount(tok.held)}
              </T>
            </View>
          </View>

          <View accessibilityRole="radiogroup" style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: c.line, borderRadius: 14, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
              <Kicker>Pay with</Kicker>
              <Kicker>Needed</Kicker>
            </View>
            {q.data.tokens.map((t) => {
              const on = t.mint === sel
              return (
                <Pressable key={t.mint} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSel(t.mint)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 46, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: c.line2, backgroundColor: on ? c.cardAlt : '#fff' }}>
                  <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.ink }} /> : null}</View>
                  <Text style={{ flex: 1, fontFamily: f.semi, fontSize: 15, color: c.ink }}>{t.symbol}</Text>
                  <Text style={{ fontFamily: f.semi, fontSize: 12, color: t.covers ? c.ok : c.warn }}>{t.covers ? 'Covered' : 'Short'}</Text>
                  <Mono style={{ width: 92, textAlign: 'right' }}>{fmtAmount(t.needed)}</Mono>
                </Pressable>
              )
            })}
          </View>

          {spark && spark.d ? (
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 14, paddingBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T v="label">This price, in {tok.symbol}</T>
                {delta != null ? (
                  <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: delta <= 0 ? c.okBg : c.warnBg }}>
                    <Text style={{ fontFamily: f.semi, fontSize: 12, color: delta <= 0 ? c.ok : c.warn }}>
                      {delta <= 0 ? '−' : '+'}
                      {fmtAmount(Math.abs(delta))} vs last month
                    </Text>
                  </View>
                ) : null}
              </View>
              <Svg width="100%" height={76} viewBox="0 0 330 76" preserveAspectRatio="none" accessibilityLabel={`From ${fmtAmount(tok.lastMonth ?? 0)} to ${fmtAmount(tok.needed)} ${tok.symbol} over 30 days`}>
                <Line x1={0} y1={10} x2={330} y2={10} stroke={c.line2} strokeDasharray="3 3" />
                <Line x1={0} y1={66} x2={330} y2={66} stroke={c.line2} strokeDasharray="3 3" />
                <Path d={spark.d} fill="none" stroke={c.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                <Circle cx={spark.end.x} cy={spark.end.y} r={4} fill={c.orange} stroke="#fff" strokeWidth={2} />
              </Svg>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Mono size={11} color={c.muted}>
                  30 DAYS AGO · {fmtAmount(tok.lastMonth ?? 0)}
                </Mono>
                <Mono size={11} color={c.muted}>
                  TODAY · {fmtAmount(tok.needed)}
                </Mono>
              </View>
            </View>
          ) : null}

          <View style={{ marginTop: 'auto', gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Save for it" kind="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/save', params: { amount, currency, name: label ?? '' } })} />
              <Button
                title="Pay"
                style={{ flex: 1.4 }}
                icon="qr-code-outline"
                onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'qr', amount, currency, label: label ?? '' } })}
              />
            </View>
            <Attribution extra={`updated ${new Date(q.data.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`} />
          </View>
        </>
      ) : null}
      {q.data && !tok ? <Notice text="None of your tokens can be used right now." /> : null}
    </Screen>
  )
}
