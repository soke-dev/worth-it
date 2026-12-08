import Ionicons from '@expo/vector-icons/Ionicons'
import { Redirect } from 'expo-router'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { walletErrorMessage, useSession } from '@/lib/session'
import { Button, Loading, Mono, Notice, Screen, T } from '@/ui/kit'
import { LogoMark } from '@/ui/logo'
import { c, f } from '@/ui/theme'

export default function ConnectScreen() {
  const { ready, user, connect, connecting } = useSession()
  const [error, setError] = useState<string | null>(null)
  if (!ready) return <Loading />
  if (user) return <Redirect href="/scan" />

  async function onConnect() {
    setError(null)
    try {
      await connect()
    } catch (e) {
      setError(walletErrorMessage(e))
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LogoMark size={36} />
          <Text style={{ fontFamily: f.bold, fontSize: 22, letterSpacing: -0.9, color: c.ink }}>
            worth it<Text style={{ color: c.orange }}>.</Text>
          </Text>
        </View>
        <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Mono size={11} color={c.muted}>
            MAINNET
          </Mono>
        </View>
      </View>

      <View style={{ height: 250, marginTop: 8 }}>
        <View style={{ position: 'absolute', left: 6, top: 18, width: 290, backgroundColor: '#fff', borderRadius: 6, overflow: 'hidden', transform: [{ rotate: '-2.5deg' }], elevation: 6 }}>
          <View style={{ height: 8, backgroundColor: c.orange }} />
          <View style={{ padding: 14, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Mono size={10} color={c.muted}>
                AUDIO / 20418
              </Mono>
              <Mono size={10} color={c.muted}>
                IKEJA
              </Mono>
            </View>
            <T v="label" style={{ fontSize: 15 }}>
              Wireless headphones
            </T>
            <Mono size={38} weight="semi">
              ₦450,000
            </Mono>
          </View>
        </View>
        <View style={{ position: 'absolute', right: 4, top: 112, width: 136, height: 136, borderRadius: 68, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '8deg' }] }}>
          <Mono size={10} color="#2A0E02">
            IN YOUR CRYPTO
          </Mono>
          <Text style={{ fontFamily: f.bold, fontSize: 22, color: c.ink, marginTop: 4 }}>SOL · SKR</Text>
          <Text style={{ fontFamily: f.semi, fontSize: 13, color: c.ink }}>BONK · USDC</Text>
        </View>
      </View>

      <T v="h1">Know what it's worth in your crypto.</T>
      <T v="body" style={{ color: c.muted }}>
        Scan any price tag. Pay, save or split it on the spot. We pay the network fees.
      </T>

      <View style={{ marginTop: 'auto', gap: 10 }}>
        {error && <Notice text={error} tone="error" />}
        <Button title="Connect wallet" icon="phone-portrait-outline" onPress={onConnect} loading={connecting} style={{ height: 56 }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {['SEEKER WALLET', 'PHANTOM', 'SOLFLARE', 'ANY MWA WALLET'].map((w) => (
            <View key={w} style={{ borderWidth: 1, borderColor: c.line, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: w === 'SEEKER WALLET' ? '#fff' : 'transparent' }}>
              <Mono size={10} color={w === 'SEEKER WALLET' ? c.ink : c.muted}>
                {w}
              </Mono>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 10, borderRadius: 10, backgroundColor: c.peach }}>
          <Ionicons name="star-outline" size={16} color="#6E2405" />
          <Text style={{ flex: 1, fontFamily: f.medium, fontSize: 13, color: '#6E2405' }}>Hold a Seeker Genesis Token? You pay no Worth It fees.</Text>
        </View>
        <Text style={{ textAlign: 'center', fontFamily: f.regular, fontSize: 12, color: c.faint, lineHeight: 17 }}>
          Connects with Mobile Wallet Adapter. Your keys stay in your wallet. Prices by{' '}
          <Text style={{ color: c.orangeInk }} onPress={() => Linking.openURL('https://www.coingecko.com')}>
            CoinGecko
          </Text>
          .
        </Text>
      </View>
    </Screen>
  )
}
