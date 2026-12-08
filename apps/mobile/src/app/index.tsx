import { Image } from 'expo-image'
import { Redirect } from 'expo-router'
import { useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { useSession, walletErrorMessage } from '@/lib/session'
import { LogoMark } from '@/ui/logo'
import { Button, Chip, Loading, Notice, Screen, Serif, TokenLogo } from '@/ui/kit'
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <LogoMark size={32} />
          <Text style={{ fontFamily: f.bold, fontSize: 20, letterSpacing: -0.9, color: c.ink }}>
            worth it<Text style={{ color: c.orange }}>.</Text>
          </Text>
        </View>
        <Chip label="Mainnet" dot />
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
          <TokenLogo symbol="SOL" size={28} />
          <Text style={{ color: '#fff', fontFamily: f.semi, fontSize: 14 }}>Covered in SOL</Text>
        </Glass>
      </View>

      <Text style={{ fontFamily: f.semi, fontSize: 34, lineHeight: 37, letterSpacing: -1.6, color: c.ink, textAlign: 'center', marginTop: 4 }}>
        Every price tag, in your <Serif size={38}>crypto.</Serif>
      </Text>
      <Text style={{ fontFamily: f.regular, fontSize: 15, lineHeight: 21, color: c.muted, textAlign: 'center' }}>Scan it. See it in SOL, USDC or SKR. Pay, save or split on the spot.</Text>

      <View style={{ marginTop: 'auto', gap: 12 }}>
        {error && <Notice text={error} tone="error" />}
        <Button title="Connect wallet" icon="wallet-outline" onPress={onConnect} loading={connecting} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Chip label="Gasless" dot />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: c.border }}>
            <TokenLogo symbol="SKR" size={18} />
            <Text style={{ fontFamily: f.medium, fontSize: 12, color: c.ink }}>Genesis holders pay no fee</Text>
          </View>
        </View>
        <Text style={{ textAlign: 'center', fontFamily: f.regular, fontSize: 11, color: c.faint }}>
          Seeker Wallet · Phantom · Solflare · Prices by{' '}
          <Text style={{ color: c.orangeInk }} onPress={() => Linking.openURL('https://www.coingecko.com')}>
            CoinGecko
          </Text>
        </Text>
      </View>
    </Screen>
  )
}
