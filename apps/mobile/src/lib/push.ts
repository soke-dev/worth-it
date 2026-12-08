import Constants from 'expo-constants'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { api } from './api'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
})

/** Asks for permission and registers this phone for "your wallet covers it" alerts. Returns an error message, or null. */
export async function enablePush(): Promise<string | null> {
  if (!Device.isDevice) return 'Alerts need a real phone.'
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('goals', { name: 'Goal alerts', importance: Notifications.AndroidImportance.HIGH })
  }
  let { status } = await Notifications.getPermissionsAsync()
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status
  if (status !== 'granted') return 'Notifications are off for Worth It in Android settings.'
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
  if (!projectId) return 'Push is not set up in this build yet (needs an EAS project id).'
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
    await api('/me', { method: 'PATCH', body: { pushToken: token, pushEnabled: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } })
    return null
  } catch (e) {
    return `Could not register for alerts: ${(e as Error).message}`
  }
}
