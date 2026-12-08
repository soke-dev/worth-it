import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import type { ComponentProps, ReactNode } from 'react'
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { c, f } from './theme'

export function Screen({ children, scroll = false, pad = true, style }: { children: ReactNode; scroll?: boolean; pad?: boolean; style?: StyleProp<ViewStyle> }) {
  const inner = <View style={[pad && s.pad, { flexGrow: 1, gap: 14 }, style]}>{children}</View>
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  )
}

type Variant = 'body' | 'small' | 'label' | 'title' | 'h1' | 'kicker'
export function T({ v = 'body', style, children, ...rest }: TextProps & { v?: Variant; children: ReactNode }) {
  return (
    <Text style={[s[v], style]} {...rest}>
      {children}
    </Text>
  )
}

export function Mono({ size = 14, weight = 'regular', color = c.ink, style, children, ...rest }: TextProps & { size?: number; weight?: 'regular' | 'medium' | 'semi'; color?: string; children: ReactNode }) {
  const family = weight === 'semi' ? f.monoSemi : weight === 'medium' ? f.monoMedium : f.mono
  return (
    <Text style={[{ fontFamily: family, fontSize: size, color, letterSpacing: size >= 28 ? -size * 0.05 : 0 }, style]} {...rest}>
      {children}
    </Text>
  )
}

export function Kicker({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.kicker, style]}>{children}</Text>
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string
  onPress?: () => void
  kind?: 'primary' | 'outline' | 'ghost' | 'orange'
  icon?: ComponentProps<typeof Ionicons>['name']
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const fg = kind === 'primary' ? '#fff' : c.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, s[`btn_${kind}`], (disabled || loading) && { opacity: 0.45 }, pressed && { opacity: 0.8 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Pressable>
  )
}

export function Card({ children, style, flush }: { children: ReactNode; style?: StyleProp<ViewStyle>; flush?: boolean }) {
  return <View style={[s.card, flush && { padding: 0 }, style]}>{children}</View>
}

export function Row({ label, value, mono, color, last }: { label: string; value: ReactNode; mono?: boolean; color?: string; last?: boolean }) {
  return (
    <View style={[s.row, !last && s.rowLine]}>
      <T v="small" style={{ color: c.muted }}>
        {label}
      </T>
      {typeof value === 'string' ? <Text style={[mono ? { fontFamily: f.mono, fontSize: 13 } : { fontFamily: f.semi, fontSize: 13 }, { color: color ?? c.ink, flexShrink: 1, textAlign: 'right' }]}>{value}</Text> : value}
    </View>
  )
}

export function Header({ title, subtitle, right, back = true }: { title: string; subtitle?: string; right?: ReactNode; back?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
      {back && (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/scan'))} style={{ width: 40, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={24} color={c.ink} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <T v="title">{title}</T>
        {subtitle ? <Mono size={12} color={c.muted}>{subtitle}</Mono> : null}
      </View>
      {right}
    </View>
  )
}

export function Chip({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'ok' | 'warn' | 'hot' }) {
  const bg = { plain: c.card, ok: c.okBg, warn: c.warnBg, hot: c.peach }[tone]
  const fg = { plain: c.muted, ok: '#17452A', warn: c.warn, hot: '#6E2405' }[tone]
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: bg, borderWidth: tone === 'plain' ? 1 : 0, borderColor: c.border, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: tone === 'plain' ? f.mono : f.semi, fontSize: tone === 'plain' ? 11 : 12, color: fg, letterSpacing: tone === 'plain' ? 0.6 : 0 }}>{label}</Text>
    </View>
  )
}

export function Attribution({ extra }: { extra?: string }) {
  return (
    <Text style={{ textAlign: 'center', fontFamily: f.regular, fontSize: 11, color: c.faint }}>
      Prices by{' '}
      <Text style={{ color: c.orangeInk, textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://www.coingecko.com')} accessibilityRole="link">
        CoinGecko
      </Text>
      {extra ? ` · ${extra}` : ''}
    </Text>
  )
}

export function Notice({ text, tone = 'warn' }: { text: string; tone?: 'warn' | 'ok' | 'error' }) {
  const bg = tone === 'ok' ? c.okBg : tone === 'error' ? c.peach : c.warnBg
  const fg = tone === 'ok' ? '#17452A' : tone === 'error' ? '#6E2405' : c.warn
  return (
    <View style={{ padding: 12, borderRadius: 12, backgroundColor: bg }}>
      <Text style={{ fontFamily: f.medium, fontSize: 13, lineHeight: 18, color: fg }}>{text}</Text>
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 }}>
      <ActivityIndicator color={c.ink} />
      {label ? <T v="small">{label}</T> : null}
    </View>
  )
}

export function Bar({ pct, color = c.ink, height = 6, track = c.line2 }: { pct: number; color?: string; height?: number; track?: string }) {
  return (
    <View style={{ height, borderRadius: 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', backgroundColor: color }} />
    </View>
  )
}

export function Ticks({ pct, count = 20, height = 22 }: { pct: number; count?: number; height?: number }) {
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * count)
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={`${Math.round(pct)} percent`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flex: 1, height, borderRadius: 2, backgroundColor: i < filled ? c.orange : c.line2 }} />
      ))}
    </View>
  )
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.paper },
  pad: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  body: { fontFamily: f.regular, fontSize: 15, color: c.ink, lineHeight: 21 },
  small: { fontFamily: f.regular, fontSize: 13, color: c.muted, lineHeight: 18 },
  label: { fontFamily: f.semi, fontSize: 13, color: c.ink },
  title: { fontFamily: f.bold, fontSize: 18, color: c.ink, letterSpacing: -0.4 },
  h1: { fontFamily: f.bold, fontSize: 32, color: c.ink, letterSpacing: -1.4, lineHeight: 34 },
  kicker: { fontFamily: f.mono, fontSize: 11, letterSpacing: 0.66, color: c.muted, textTransform: 'uppercase' },
  card: { backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.line, padding: 14, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, gap: 12 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: c.line2 },
  btn: { height: 52, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  btn_primary: { backgroundColor: c.ink },
  btn_outline: { borderWidth: 1.5, borderColor: c.ink, backgroundColor: 'transparent' },
  btn_ghost: { backgroundColor: 'transparent' },
  btn_orange: { backgroundColor: c.orange },
  btnText: { fontFamily: f.semi, fontSize: 16 },
})
