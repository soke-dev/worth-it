export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')

export const APP_IDENTITY = {
  name: 'Worth It',
  uri: API_URL || 'https://worthit.invalid',
  icon: 'favicon.ico',
}

export const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'KES', 'GHS', 'ZAR'] as const
