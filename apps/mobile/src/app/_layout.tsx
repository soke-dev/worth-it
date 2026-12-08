import '../global.css'

import { GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold } from '@expo-google-fonts/geist-mono'
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from '@expo-google-fonts/geist'
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createSolanaMainnet, MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { Stack } from 'expo-router/stack'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { APP_IDENTITY } from '@/lib/config'
import { SessionProvider } from '@/lib/session'
import { c } from '@/ui/theme'
import { UpdatePrompt } from '@/ui/update-prompt'

SplashScreen.preventAutoHideAsync().catch(() => {})

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 20_000 } } })
// The wallet only needs the chain id; all reads and sends go through our backend, which holds the RPC key.
const cluster = createSolanaMainnet({ label: 'Mainnet', url: 'https://api.mainnet-beta.solana.com' })

export default function RootLayout() {
  const [loaded] = useFonts({ InstrumentSerif_400Regular_Italic, Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, GeistMono_400Regular, GeistMono_500Medium, GeistMono_600SemiBold })
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {})
  }, [loaded])
  if (!loaded) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <MobileWalletProvider cluster={cluster} identity={APP_IDENTITY}>
            <SessionProvider>
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper }, animation: 'slide_from_right' }} />
              <UpdatePrompt />
            </SessionProvider>
          </MobileWalletProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
