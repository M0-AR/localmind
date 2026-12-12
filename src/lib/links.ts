import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value, window.location.href)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export async function openExternal(value: string): Promise<void> {
  if (!isHttpUrl(value)) return
  const url = new URL(value, window.location.href).href
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url })
      return
    } catch {
      // Fall through to the window fallback.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}
