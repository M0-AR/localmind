import Dexie, { type Table } from 'dexie'
import { DEFAULT_SETTINGS } from './catalog'
import type { Chat, InstalledModel, Settings } from './types'

interface MetaRow {
  key: string
  value: unknown
}

const demoSession = new URLSearchParams(window.location.search).has('demo')

class LocalMindDB extends Dexie {
  chats!: Table<Chat, string>
  installed!: Table<InstalledModel, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super(demoSession ? 'localmind-demo' : 'localmind')
    this.version(1).stores({
      chats: 'id, updatedAt',
      installed: 'modelId',
      meta: 'key',
    })
  }
}

export const db = new LocalMindDB()

export async function readSettings(): Promise<Settings> {
  const row = await db.meta.get('settings')
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings> | undefined) ?? {}) }
}

export async function writeSettings(settings: Settings): Promise<void> {
  await db.meta.put({ key: 'settings', value: settings })
}
