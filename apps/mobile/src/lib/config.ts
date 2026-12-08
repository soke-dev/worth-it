// Public address of our backend (no secrets). The fallback keeps OTA updates working
// even when an update is exported without the .env file.
const DEFAULT_API_URL = 'https://api-production-7c68dee0.up.railway.app'
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, '')

export const APP_IDENTITY = {
  name: 'Worth It',
  uri: API_URL || 'https://worthit.invalid',
  // Relative to uri: the API serves the admin console, which hosts the app icon.
  icon: 'admin/icon-192.png',
}

export const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'KES', 'GHS', 'ZAR'] as const
