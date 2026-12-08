import Ionicons from '@expo/vector-icons/Ionicons'
import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSession } from '@/lib/session'
import { c, f } from '@/ui/theme'

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  goals: ['disc-outline', 'disc'],
  split: ['receipt-outline', 'receipt'],
  wallet: ['wallet-outline', 'wallet'],
}
const ORDER = ['goals', 'split', 'scan', 'wallet']

export default function TabsLayout() {
  const { ready, user } = useSession()
  const insets = useSafeAreaInsets()
  if (ready && !user) return <Redirect href="/" />

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.paper } }}
      tabBar={({ state, navigateToTab }) => {
        const routes = ORDER.map((name) => state.routes.find((r) => r.name === name)).filter(Boolean) as typeof state.routes
        return (
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.line, backgroundColor: '#F7F6F1', paddingBottom: Math.max(insets.bottom, 8), paddingTop: 6 }}>
            {routes.map((route) => {
              const focused = state.routes[state.index]?.key === route.key
              const go = () => navigateToTab(route.key)
              if (route.name === 'scan') {
                return (
                  <Pressable key={route.key} accessibilityRole="button" accessibilityLabel="Scan" onPress={go} style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: c.orange, alignItems: 'center', justifyContent: 'center', marginTop: -26, borderWidth: 5, borderColor: c.paper }}>
                    <Ionicons name="scan-outline" size={24} color={c.ink} />
                  </Pressable>
                )
              }
              const [off, on] = ICONS[route.name]
              const label = route.name[0].toUpperCase() + route.name.slice(1)
              return (
                <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} onPress={go} style={{ minWidth: 64, alignItems: 'center', gap: 3, paddingVertical: 6 }}>
                  <Ionicons name={focused ? on : off} size={22} color={focused ? c.ink : c.faint} />
                  <Text style={{ fontFamily: focused ? f.bold : f.semi, fontSize: 11, color: focused ? c.ink : c.faint }}>{label}</Text>
                </Pressable>
              )
            })}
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
