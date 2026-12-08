import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { api, type Quote } from '@/lib/api'
import { amount as fmtAmount, money } from '@/lib/format'
import { Attribution, Bar, Button, Card, Header, Loading, Notice, Screen, Serif, T, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

function sparkPath(series: number[], w: number, h: number) {
  if (series.length < 2) return { d: '', end: { x: 0, y: 0 } }
  const min = Math.min(...series)
  const max = Math.max(...series)
  const span = max - min || 1
  const pts = series.map((v, i) => ({ x: (i / (series.length - 1)) * (w - 10) + 5, y: h - 6 - ((v - min) / span) * (h - 12) }))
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
  const spark = tok ? sparkPath(tok.series, 330, 56) : null
  const delta = tok?.lastMonth != null ? tok.needed - tok.lastMonth : null

  return (
    <Screen scroll>
      <Header title={label || 'What it costs you'} subtitle={source === 'scan' ? 'Read from the tag' : undefined} />
      {q.isLoading ? <Loading label="Checking prices on CoinGecko…" /> : null}
      {q.error ? <Notice text={(q.error as Error).message} tone="error" /> : null}
      {q.data && tok ? (
        <>
          <View style={{ alignItems: 'center', paddingTop: 4 }}>
            <T v="small" style={{ fontSize: 14 }}>
              {money(price, currency)} costs you
            </T>
            <Text style={{ marginTop: 2 }} adjustsFontSizeToFit numberOfLines={1}>
              <Text style={{ fontFamily: f.semi, fontSize: 62, letterSpacing: -3.4, color: c.ink }}>{fmtAmount(tok.needed)}</Text>
              <Serif size={40}> {tok.symbol}</Serif>
            </Text>
            <Text style={{ fontFamily: f.mono, fontSize: 11, color: c.muted }}>
              1 {tok.symbol} = {money(tok.priceFiat, currency)} · ${q.data.usd.toFixed(2)}
            </Text>
          </View>

          <View style={{ gap: 6 }}>
            <Bar pct={tok.needed > 0 ? (tok.held / tok.needed) * 100 : 0} color={tok.covers ? c.ink : c.orange} height={10} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: f.semi, fontSize: 12, color: tok.covers ? c.ok : c.warn }}>{tok.covers ? `Covered · ${fmtAmount(tok.held - tok.needed)} ${tok.symbol} left after` : `Short by ${fmtAmount(tok.short)} ${tok.symbol}`}</Text>
              <T v="small" style={{ fontSize: 12 }}>
                you have {fmtAmount(tok.held)}
              </T>
            </View>
          </View>

          <Card style={{ padding: 6, gap: 0 }}>
            {q.data.tokens.map((t) => {
              const on = t.mint === sel
              return (
                <Pressable key={t.mint} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSel(t.mint)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 54, paddingHorizontal: 12, borderRadius: 18, backgroundColor: on ? '#fff' : 'transparent' }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: on ? 2 : 1.5, borderColor: on ? c.ink : '#C9C5B9', alignItems: 'center', justifyContent: 'center' }}>{on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.ink }} /> : null}</View>
                  <TokenLogo symbol={t.symbol} size={26} />
                  <Text style={{ flex: 1, fontFamily: f.semi, fontSize: 15, color: c.ink }}>{t.symbol}</Text>
                  <Text style={{ fontFamily: f.semi, fontSize: 12, color: t.covers ? c.ok : c.warn }}>{t.covers ? 'Covered' : 'Short'}</Text>
                  <Text style={{ fontFamily: f.mono, fontSize: 14, color: c.ink, width: 80, textAlign: 'right' }}>{fmtAmount(t.needed)}</Text>
                </Pressable>
              )
            })}
          </Card>

          {spark && spark.d ? (
            <Card style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T v="label">Last month vs today</T>
                {delta != null ? (
                  <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: delta <= 0 ? c.okBg : c.warnBg }}>
                    <Text style={{ fontFamily: f.semi, fontSize: 12, color: delta <= 0 ? c.ok : c.warn }}>
                      {delta <= 0 ? '−' : '+'}
                      {fmtAmount(Math.abs(delta))} {tok.symbol}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Svg width="100%" height={56} viewBox="0 0 330 56" preserveAspectRatio="none" accessibilityLabel={`From ${fmtAmount(tok.lastMonth ?? 0)} to ${fmtAmount(tok.needed)} ${tok.symbol} over 30 days`}>
                <Path d={spark.d} fill="none" stroke={c.ink} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
                <Circle cx={spark.end.x} cy={spark.end.y} r={5} fill={c.orange} stroke="#fff" strokeWidth={2} />
              </Svg>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="small" style={{ fontSize: 11 }}>
                  30 days ago · {fmtAmount(tok.lastMonth ?? 0)} {tok.symbol}
                </T>
                <T v="small" style={{ fontSize: 11 }}>
                  Today · {fmtAmount(tok.needed)} {tok.symbol}
                </T>
              </View>
            </Card>
          ) : null}

          <View style={{ marginTop: 'auto', gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Save for it" kind="outline" icon="disc-outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/save', params: { amount, currency, name: label ?? '' } })} />
              <Button title="Pay" icon="pricetag-outline" style={{ flex: 1.3 }} onPress={() => router.navigate({ pathname: '/scan', params: { mode: 'qr', amount, currency, label: label ?? '' } })} />
            </View>
            <Attribution extra={`gasless · updated ${new Date(q.data.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`} />
          </View>
        </>
      ) : null}
      {q.data && !tok ? <Notice text="None of your tokens can be used right now." /> : null}
    </Screen>
  )
}
