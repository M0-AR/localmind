import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { downloadText, safeFileName } from './text'

export async function saveTextFile(filename: string, text: string, mime: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    downloadText(filename, text, mime)
    return
  }
  const { uri } = await Filesystem.writeFile({
    path: `exports/${safeFileName(filename)}`,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
    recursive: true,
  })
  try {
    await Share.share({ title: filename, url: uri })
  } catch (error) {
    if (!/cancel/i.test(String(error))) throw error
  }
}
