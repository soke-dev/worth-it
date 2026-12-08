import Ionicons from '@expo/vector-icons/Ionicons'
import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSession } from '@/lib/session'
import { c } from '@/ui/theme'

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap, string]> = {
  goals: ['disc-outline', 'disc', 'Goals'],
  split: ['receipt-outline', 'receipt', 'Split'],
  wallet: ['wallet-outline', 'wallet', 'Wallet'],
}
const ORDER = ['goals', 'split', 'scan', 'wallet']

/** A floating white pill with an orange Scan button in the middle. */
export default function TabsLayout() {
  const { ready, user } = useSession()
  const insets = useSafeAreaInsets()
  if (ready && !user) return <Redirect href="/" />

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.paper } }}
      tabBar={({ state, navigateToTab }) => {
        const routes = ORDER.map((name) => state.routes.find((r) => r.name === name)).filter(Boolean) as typeof state.routes
        const current = state.routes[state.index]?.name
        if (current === 'scan') return null
        return (
          <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: Math.max(insets.bottom, 12) + 4 }}>
            <View style={{ height: 70, borderRadius: 999, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, borderWidth: 1, borderColor: c.line, shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}>
              {routes.map((route) => {
                const focused = current === route.name
                const go = () => navigateToTab(route.key)
                if (route.name === 'scan') {
                  return (
                    <Pressable key={route.key} accessibilityRole="button" accessibilityLabel="Scan" onPress={go} style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="scan-outline" size={24} color={c.ink} />
                    </Pressable>
                  )
                }
                const [off, on, label] = ICONS[route.name]
                return (
                  <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: focused }} onPress={go} style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? c.ink : 'transparent' }}>
                    <Ionicons name={focused ? on : off} size={22} color={focused ? '#fff' : c.muted} />
                  </Pressable>
                )
              })}
            </View>
          </View>
        )
      }}
    >
      <Tabs.Screen name="scan" />
      <Tabs.Screen name="goals" />
      <Tabs.Screen name="split" />
      <Tabs.Screen name="wallet" />
    </Tabs>
  )
}
