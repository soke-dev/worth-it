import Ionicons from '@expo/vector-icons/Ionicons'
import { recognizeText } from '@infinitered/react-native-mlkit-text-recognition'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CURRENCIES } from '@/lib/config'
import { money } from '@/lib/format'
import { parseBankDetails } from '@/lib/parse-bank'
import { findPrice, parseReceipt } from '@/lib/parse-price'
import { useKeyboardHeight } from '@/lib/keyboard'
import { useSession } from '@/lib/session'
import { parseSolanaPay } from '@/lib/solana-pay'
import { Attribution, Button, Mono, T } from '@/ui/kit'
import { c, f } from '@/ui/theme'

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
type Mode = 'price' | 'receipt' | 'qr'

export default function ScanScreen() {
  const keyboard = useKeyboardHeight()
  const params = useLocalSearchParams<{ mode?: Mode; amount?: string; currency?: string; label?: string }>()
  const { user } = useSession()
  const [permission, requestPermission] = useCameraPermissions()
  const camera = useRef<CameraView>(null)
  const [mode, setMode] = useState<Mode>(params.mode ?? 'price')
  const [focused, setFocused] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [typed, setTyped] = useState('')
  const [currency, setCurrency] = useState(params.currency ?? user?.currency ?? 'NGN')
  const handled = useRef(false)

  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      handled.current = false
      if (params.mode) setMode(params.mode)
      return () => setFocused(false)
    }, [params.mode]),
  )

  const pendingAmount = params.amount ? Number(params.amount) : null

  async function capture() {
    if (!camera.current || busy) return
    setBusy(true)
    setMessage(null)
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.7 })
      if (!photo?.uri) throw new Error('No photo')
      const text = await recognizeText(photo.uri)
      if (mode === 'price') {
        const price = findPrice(text, currency)
        if (!price) return setMessage('No price found. Get closer to the tag, or type it in.')
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
        router.push({ pathname: '/result', params: { amount: String(price.amount), currency: price.currency ?? currency, source: 'scan' } })
      } else if (mode === 'qr') {
        // Pay mode: the shutter reads a "pay by transfer" sign; Solana Pay codes are read without it.
        const bank = parseBankDetails(text)
        if (!bank) return setMessage('No account number found. Get closer to the sign, or tap the keypad to type it.')
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
        router.push({ pathname: '/bank', params: { ...bank, accountName: bank.accountName ?? '', ...(pendingAmount ? { amount: String(pendingAmount) } : {}), label: params.label ?? '' } })
      } else {
        const receipt = parseReceipt(text)
        if (!receipt.lines.length) return setMessage('No items found. Flatten the receipt and try again.')
        router.push({ pathname: '/bill/new', params: { data: JSON.stringify({ ...receipt, currency }) } })
      }
    } catch (e) {
      setMessage(`Could not read that: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  function onCode(result: BarcodeScanningResult) {
    if (handled.current || mode !== 'qr') return
    const data = result.data.trim()
    const bill = /(?:worthit:\/\/|\/)bill\/([0-9a-f-]{36})/i.exec(data)
    if (bill) {
      handled.current = true
      return router.push(`/bill/${bill[1]}`)
    }
    const req = parseSolanaPay(data)
    if ('error' in req) return setMessage(req.error)
    if (req.splToken && req.splToken !== USDC) return setMessage('This shop asks for a token other than USDC. Worth It pays shops in USDC.')
    if (!req.splToken && req.amount) return setMessage('This code asks for SOL. Ask the shop for a USDC Solana Pay code.')
    handled.current = true
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    router.push({
      pathname: '/pay',
      params: {
        recipient: req.recipient,
        ...(req.amount ? { usdcAmount: String(req.amount) } : pendingAmount ? { amount: String(pendingAmount), currency } : {}),
        references: req.references.join(','),
        label: req.label ?? params.label ?? '',
        message: req.message ?? req.memo ?? '',
      },
    })
  }

  function submitTyped() {
    const n = Number(typed.replace(/[^\d.]/g, ''))
    if (!(n > 0)) return setMessage('Type a price, like 450000')
    setManual(false)
    setTyped('')
    router.push({ pathname: '/result', params: { amount: String(n), currency, source: 'scan' } })
  }

  const cycleCurrency = () => setCurrency(CURRENCIES[(CURRENCIES.indexOf(currency as (typeof CURRENCIES)[number]) + 1) % CURRENCIES.length])

  return (
    <View style={{ flex: 1, backgroundColor: '#1A1916' }}>
      {permission?.granted && focused ? (
        <CameraView
          ref={camera}
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={mode === 'qr' ? onCode : undefined}
        />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}>
          {permission && !permission.granted ? (
            <>
              <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 17, textAlign: 'center' }}>Worth It reads prices with your camera. Nothing is uploaded.</Text>
              <Button title="Allow camera" kind="orange" onPress={requestPermission} />
            </>
          ) : (
            <ActivityIndicator color="#fff" />
          )}
        </View>
      )}

      <SafeAreaView edges={['top']} style={{ position: 'absolute', left: 16, right: 16, top: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change currency" onPress={cycleCurrency} style={pill}>
            <Mono size={12} color="#fff">
              {currency}
            </Mono>
            <Ionicons name="swap-horizontal" size={14} color="#fff" />
          </Pressable>
          {pendingAmount ? (
            <View style={pill}>
              <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 13 }}>Paying {money(pendingAmount, currency)}: scan their code or bank sign</Text>
            </View>
          ) : null}
        </View>
      </SafeAreaView>

      {mode !== 'qr' && permission?.granted ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 40, right: 40, top: '24%', height: mode === 'price' ? 150 : 320, borderWidth: 2.5, borderColor: c.orange, borderRadius: 20 }} />
      ) : null}
      {mode === 'qr' && permission?.granted ? <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', top: '22%', width: 240, height: 240, borderWidth: 2.5, borderColor: c.orange, borderRadius: 28 }} /> : null}

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: keyboard, backgroundColor: c.paper, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, paddingTop: 12, gap: 14 }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: c.border }} />
        {message ? (
          <View style={{ padding: 12, borderRadius: 16, backgroundColor: c.warnBg }}>
            <Text style={{ fontFamily: f.medium, fontSize: 13, color: c.warn }}>{message}</Text>
          </View>
        ) : (
          <T v="small" style={{ textAlign: 'center' }}>
            {mode === 'price' ? 'Point at a price tag and tap the button.' : mode === 'receipt' ? 'Fit the whole receipt in the frame.' : "Point at a Solana Pay or Split code, or tap to read the shop's bank details."}
          </T>
        )}
        {mode === 'qr' ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/bank', params: pendingAmount ? { amount: String(pendingAmount), label: params.label ?? '' } : {} })}
            style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}
          >
            <Text style={{ fontFamily: f.semi, fontSize: 14, color: c.orangeInk }}>No code or sign? Type bank details</Text>
          </Pressable>
        ) : null}

        {manual ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={cycleCurrency} style={{ height: 52, paddingHorizontal: 16, borderRadius: 999, backgroundColor: c.paper2, justifyContent: 'center' }}>
              <Mono weight="semi">{currency}</Mono>
            </Pressable>
            <TextInput
              autoFocus
              accessibilityLabel="Price"
              keyboardType="decimal-pad"
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={submitTyped}
              placeholder="450000"
              placeholderTextColor={c.faint}
              style={{ flex: 1, height: 52, borderRadius: 999, backgroundColor: c.paper2, paddingHorizontal: 18, fontFamily: f.semi, fontSize: 20, color: c.ink }}
            />
            <Button title="Go" onPress={submitTyped} style={{ width: 70, height: 52 }} />
          </View>
        ) : null}

        <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 999, backgroundColor: c.paper2 }}>
          {(
            [
              ['price', 'Price tag'],
              ['receipt', 'Receipt'],
              ['qr', 'Pay'],
            ] as const
          ).map(([m, label]) => (
            <Pressable
              key={m}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
              onPress={() => {
                setMode(m)
                setMessage(null)
                handled.current = false
              }}
              style={{ flex: 1, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? c.ink : 'transparent' }}
            >
              <Text style={{ fontFamily: f.semi, fontSize: 14, color: mode === m ? '#fff' : c.muted }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Type a price instead" onPress={() => setManual((v) => !v)} style={side}>
            <Ionicons name="keypad-outline" size={20} color={c.ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mode === 'qr' ? 'Read bank details' : 'Capture'}
            disabled={busy || !permission?.granted}
            onPress={capture}
            style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: c.ink, padding: 5 }}
          >
            <View style={{ flex: 1, borderRadius: 33, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center' }}>{busy ? <ActivityIndicator color={c.ink} /> : null}</View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Goals" onPress={() => router.navigate('/goals')} style={side}>
            <Ionicons name="disc-outline" size={20} color={c.ink} />
          </Pressable>
        </View>
        <Attribution extra="read on this phone, nothing uploaded" />
      </View>
    </View>
  )
}

const pill = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }
const side = { width: 50, height: 50, borderRadius: 25, backgroundColor: c.paper2, alignItems: 'center' as const, justifyContent: 'center' as const }
