import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'
import { Image } from 'expo-image'
import { Redirect } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { useSession, walletErrorMessage } from '@/lib/session'
import { LogoMark } from '@/ui/logo'
import { Button, Loading, Notice, Screen, Serif, TokenLogo } from '@/ui/kit'
import { c, f } from '@/ui/theme'

function Glass({ children, style }: { children: React.ReactNode; style: object }) {
  return (
    <View style={[{ position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingLeft: 6, paddingRight: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.24)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)' }, style]}>{children}</View>
  )
}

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <LogoMark size={32} />
        <Text style={{ fontFamily: f.bold, fontSize: 20, letterSpacing: -0.9, color: c.ink }}>
          worth it<Text style={{ color: c.orange }}>.</Text>
        </Text>
      </View>

      <View style={{ height: 320, borderRadius: 28, overflow: 'hidden', backgroundColor: '#8C8B62' }}>
        <Image source={require('../../assets/images/hero.jpg')} style={{ width: '100%', height: '100%' }} contentFit="cover" contentPosition={{ top: '25%' }} accessibilityLabel="A young man smiling and holding out his phone" />
        <Glass style={{ right: 14, top: 16 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: f.semi, fontSize: 13 }}>₦</Text>
          </View>
          <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 14 }}>Headphones ₦450,000</Text>
        </Glass>
        <Glass style={{ left: 14, bottom: 18 }}>
          <View style={{ flexDirection: 'row' }} accessibilityLabel="SOL, USDC and SKR">
            {['SOL', 'USDC', 'SKR'].map((s, i) => (
              <View key={s} style={{ marginLeft: i ? -8 : 0, borderRadius: 16, borderWidth: 2, borderColor: '#fff' }}>
                <TokenLogo symbol={s} size={26} />
              </View>
            ))}
          </View>
          <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 14 }}>Pay in any token</Text>
        </Glass>
        <Glass style={{ left: 14, top: 160 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="gas-station-off" size={17} color={c.orange} />
          </View>
          <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 14 }}>Gasless</Text>
        </Glass>
      </View>

      <Text style={{ fontFamily: f.semi, fontSize: 34, lineHeight: 37, letterSpacing: -1.6, color: c.ink, textAlign: 'center', marginTop: 4 }}>
        Every price tag, in your <Serif size={38}>crypto.</Serif>
      </Text>
      <Text style={{ fontFamily: f.regular, fontSize: 15, lineHeight: 21, color: c.muted, textAlign: 'center' }}>Scan it. See it in SOL, USDC or SKR. Pay, save or split on the spot.</Text>

      <View style={{ marginTop: 'auto', gap: 12 }}>
        {error && <Notice text={error} tone="error" />}
        <Button title="Connect wallet" icon="wallet-outline" onPress={onConnect} loading={connecting} />
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://www.coingecko.com')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#2FA84F' }} />
          <Text style={{ fontFamily: f.medium, fontSize: 12, color: c.muted }}>
            Live prices and rates by <Text style={{ color: c.orangeInk, fontFamily: f.semi }}>CoinGecko</Text>
          </Text>
        </Pressable>
      </View>
    </Screen>
  )
}
