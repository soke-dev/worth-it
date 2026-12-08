import * as Updates from 'expo-updates'
import { useEffect, useState } from 'react'
import { AppState, Modal, View } from 'react-native'
import { Button, Serif, T } from '@/ui/kit'
import { c } from '@/ui/theme'

// Looks for a new over-the-air update on launch and whenever the app comes back to the
// foreground, downloads it, then offers a restart to load it.
export function UpdatePrompt() {
  const { isUpdatePending } = Updates.useUpdates()
  const [later, setLater] = useState(false)
  const [restarting, setRestarting] = useState(false)

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return
    const check = async () => {
      try {
        const r = await Updates.checkForUpdateAsync()
        if (r.isAvailable) await Updates.fetchUpdateAsync()
      } catch {
        // Offline or a check already running: try again next time the app opens.
      }
    }
    void check()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check()
    })
    return () => sub.remove()
  }, [])

  async function restart() {
    setRestarting(true)
    try {
      await Updates.reloadAsync()
    } catch {
      setRestarting(false)
    }
  }

  return (
    <Modal visible={isUpdatePending && !later} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setLater(true)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(18,18,18,0.45)', justifyContent: 'flex-end', padding: 14 }}>
        <View style={{ backgroundColor: c.paper, borderRadius: 28, padding: 22, gap: 14 }}>
          <View style={{ gap: 6 }}>
            <T v="h1" style={{ fontSize: 28, lineHeight: 31 }}>
              Update <Serif size={32}>ready</Serif>
            </T>
            <T v="small" style={{ fontSize: 14 }}>A newer version of Worth It has downloaded. Restart to load it; it takes a second.</T>
          </View>
          <Button title="Restart now" icon="refresh" onPress={restart} loading={restarting} />
          <Button title="Later" kind="ghost" onPress={() => setLater(true)} />
        </View>
      </View>
    </Modal>
  )
}
