import Ionicons from '@expo/vector-icons/Ionicons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import type { ComponentProps, ReactNode } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { c, f } from './theme'

type IconName = ComponentProps<typeof Ionicons>['name']

export function Screen({ children, scroll = false, pad = true, style }: { children: ReactNode; scroll?: boolean; pad?: boolean; style?: StyleProp<ViewStyle> }) {
  const inner = <View style={[pad && s.pad, { flexGrow: 1, gap: 14 }, style]}>{children}</View>
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      {/* Edge-to-edge Android doesn't resize the window for the keyboard, so make room for it here. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {scroll ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            {inner}
          </ScrollView>
        ) : (
          inner
        )}
      </KeyboardAvoidingView>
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

/** The italic serif accent word used in headings: "Every price tag, in your *crypto.*" */
export function Serif({ children, size, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: f.serif, fontWeight: '400', letterSpacing: 0 }, size ? { fontSize: size } : null, style]}>{children}</Text>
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

/** Pill buttons. Primary is solid black with an orange icon; outline is white with a light border. */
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
  kind?: 'primary' | 'outline' | 'ghost' | 'orange' | 'light'
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const fg = kind === 'primary' ? '#fff' : c.ink
  const iconColor = kind === 'primary' ? c.orange : c.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [s.btn, s[`btn_${kind}`], (disabled || loading) && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.98 }] }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={20} color={iconColor} /> : null}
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
      <T v="small" style={{ color: c.muted, fontSize: 14 }}>
        {label}
      </T>
      {typeof value === 'string' ? <Text style={[mono ? { fontFamily: f.mono, fontSize: 14 } : { fontFamily: f.semi, fontSize: 14 }, { color: color ?? c.ink, flexShrink: 1, textAlign: 'right' }]}>{value}</Text> : value}
    </View>
  )
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={6}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/scan')))}
      style={s.circ}
    >
      <Ionicons name="chevron-back" size={20} color={c.ink} />
    </Pressable>
  )
}

/** Screen header: round back button, title with an optional serif accent word, optional right slot. */
export function Header({ title, accent, subtitle, right, back = true }: { title: string; accent?: string; subtitle?: string; right?: ReactNode; back?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      {back && <BackButton />}
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {title}
          {accent ? (
            <>
              {' '}
              <Serif size={24}>{accent}</Serif>
            </>
          ) : null}
        </Text>
        {subtitle ? <T v="small">{subtitle}</T> : null}
      </View>
      {right}
    </View>
  )
}

export function Chip({ label, tone = 'plain', dot }: { label: string; tone?: 'plain' | 'ok' | 'warn' | 'hot' | 'dark'; dot?: boolean }) {
  const bg = { plain: '#fff', ok: c.okBg, warn: c.warnBg, hot: c.peach, dark: c.ink }[tone]
  const fg = { plain: c.ink, ok: '#17452A', warn: c.warn, hot: '#6E2405', dark: '#fff' }[tone]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: bg, borderWidth: tone === 'plain' ? 1 : 0, borderColor: c.border, alignSelf: 'flex-start' }}>
      {dot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tone === 'dark' ? '#6FD08F' : c.ok }} /> : null}
      <Text style={{ fontFamily: f.medium, fontSize: 12, color: fg }}>{label}</Text>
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
    <View style={{ padding: 14, borderRadius: 18, backgroundColor: bg }}>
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

export function Bar({ pct, color = c.ink, height = 8, track = c.line }: { pct: number; color?: string; height?: number; track?: string }) {
  return (
    <View style={{ height, borderRadius: 999, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', borderRadius: 999, backgroundColor: color }} />
    </View>
  )
}

/** Rounded progress segments, used for goals. */
export function Ticks({ pct, count = 10, height = 24 }: { pct: number; count?: number; height?: number }) {
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * count)
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={`${Math.round(pct)} percent`}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flex: 1, height, borderRadius: 999, backgroundColor: i < filled ? c.orange : c.line }} />
      ))}
    </View>
  )
}

const LOGOS: Record<string, number> = {
  SOL: require('../../assets/tokens/sol.png'),
  USDC: require('../../assets/tokens/usdc.png'),
  SKR: require('../../assets/tokens/skr.jpg'),
}

/** Token logo: bundled for SOL, USDC and SKR, a lettered circle for anything else. */
export function TokenLogo({ symbol, size = 26 }: { symbol: string; size?: number }) {
  const src = LOGOS[symbol]
  if (src) {
    const pad = symbol === 'SOL' ? size * 0.18 : 0
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#000', overflow: 'hidden', padding: pad }}>
        <Image source={src} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityIgnoresInvertColors />
      </View>
    )
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontFamily: f.bold, fontSize: size * 0.36 }}>{symbol.slice(0, 3)}</Text>
    </View>
  )
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.paper },
  pad: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 16 },
  body: { fontFamily: f.regular, fontSize: 15, color: c.ink, lineHeight: 21 },
  small: { fontFamily: f.regular, fontSize: 13, color: c.muted, lineHeight: 18 },
  label: { fontFamily: f.semi, fontSize: 14, color: c.ink },
  title: { fontFamily: f.semi, fontSize: 22, color: c.ink, letterSpacing: -0.7 },
  h1: { fontFamily: f.semi, fontSize: 34, color: c.ink, letterSpacing: -1.6, lineHeight: 37 },
  kicker: { fontFamily: f.monoMedium, fontSize: 11, letterSpacing: 0.88, color: c.muted, textTransform: 'uppercase' },
  card: { backgroundColor: c.card, borderRadius: 24, padding: 16, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11, gap: 12 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: c.line },
  circ: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 58, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  btn_primary: { backgroundColor: c.ink, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  btn_outline: { borderWidth: 1.5, borderColor: c.border, backgroundColor: '#fff' },
  btn_ghost: { backgroundColor: 'transparent' },
  btn_orange: { backgroundColor: c.orange },
  btn_light: { backgroundColor: '#fff' },
  btnText: { fontFamily: f.semi, fontSize: 16 },
})
