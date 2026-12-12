import { mkdir } from 'node:fs/promises'
import QRCode from 'qrcode'

const outDir = new URL('../public/qr/', import.meta.url)
await mkdir(outDir, { recursive: true })

const targets = {
  android: 'https://github.com/M0-AR/localmind/releases/latest/download/localmind-android.apk',
  ios: 'https://M0-AR.github.io/localmind/preview.html#ios-guide',
  web: 'https://M0-AR.github.io/localmind/preview.html#demo',
}

const options = {
  width: 480,
  margin: 4,
  errorCorrectionLevel: 'M',
  color: {
    dark: '#12100e',
    light: '#fff8ea',
  },
}

for (const [name, url] of Object.entries(targets)) {
  await QRCode.toFile(new URL(`${name}.png`, outDir).pathname, url, options)
  console.log(`${name}.png -> ${url}`)
}
