import { fromByteArray, toByteArray } from 'react-native-quick-base64'

export const toBase64 = (bytes: Uint8Array) => fromByteArray(bytes)
export const fromBase64 = (b64: string) => toByteArray(b64)
