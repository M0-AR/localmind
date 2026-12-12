import { Capacitor } from '@capacitor/core'
import { Device } from '@capacitor/device'
import { create } from 'zustand'
import { CATALOG, DEFAULT_SETTINGS, defaultParams, recommendedModel } from './catalog'
import { db, readSettings, writeSettings } from './db'
import { engine } from './lib/engine'
import {
  buildPrompt,
  clamp,
  guessNameFromUrl,
  safeFileName,
  splitThink,
  titleFrom,
  uid,
} from './lib/text'
import { saveTextFile } from './lib/save'
import type {
  Chat,
  Delta,
  DeviceState,
  DownloadState,
  EngineStatus,
  GenParams,
  InstalledModel,
  Message,
  ModelDef,
  Settings,
  Toast,
  View,
} from './types'

interface AppState {
  ready: boolean
  demo: boolean
  chats: Chat[]
  installed: InstalledModel[]
  customModels: ModelDef[]
  settings: Settings
  device: DeviceState
  engineStatus: EngineStatus
  downloads: Record<string, DownloadState>
  view: View
  activeChatId: string
  sidebarOpen: boolean
  panelOpen: boolean
  generatingChatId: string | null
  stopping: boolean
  toast: Toast | null

  init: () => Promise<void>
  toastMessage: (message: string, kind?: Toast['kind']) => void
  closeToast: () => void
  setView: (view: View) => void
  setSidebarOpen: (open: boolean) => void
  setPanelOpen: (open: boolean) => void
  setSettings: (patch: Partial<Settings>) => void
  setDeviceRam: (ramGB: number) => void
  resolveModel: (id: string) => ModelDef | undefined
  newChat: () => Promise<void>
  selectChat: (id: string) => void
  deleteChat: (id: string) => Promise<void>
  renameChat: (id: string, title: string) => void
  updateChatModel: (id: string, modelId: string) => void
  updateChatParams: (id: string, patch: Partial<GenParams>) => void
  updateChatSystemPrompt: (id: string, prompt: string) => void
  send: (text: string) => Promise<void>
  stop: () => Promise<void>
  regenerate: () => Promise<void>
  installModel: (model: ModelDef) => Promise<void>
  activateModel: (modelId: string, silent?: boolean) => Promise<void>
  deleteModel: (modelId: string) => Promise<void>
  addCustomModel: (url: string, name?: string) => Promise<boolean>
  removeCustomModel: (modelId: string) => Promise<void>
  exportData: () => void
  importData: (file: File) => Promise<void>
  exportChat: (chatId: string) => void
  clearChats: () => Promise<void>
  clearModels: () => Promise<void>
  resetApp: () => Promise<void>
  reloadModel: () => Promise<void>
  runCompletion: (chatId: string, assistantId: string) => Promise<void>
}

const demoParam = new URLSearchParams(window.location.search).get('demo')
const isDemoSession = demoParam !== null
const DEMO_CHAT_ID = 'demo-private-launch'

let initializing = false

let activeCompletion: Promise<void> | null = null
let chatWrites: Promise<void> = Promise.resolve()

function persistChat(chat: Chat): void {
  chatWrites = chatWrites
    .then(async () => {
      await db.chats.put(chat)
    })
    .catch(() => undefined)
}

async function flushChatWrites(): Promise<void> {
  await chatWrites
}

async function waitForCompletion(): Promise<void> {
  if (activeCompletion) await activeCompletion.catch(() => undefined)
}

async function trackCompletion(promise: Promise<void>): Promise<void> {
  activeCompletion = promise
  try {
    await promise
  } finally {
    if (activeCompletion === promise) activeCompletion = null
  }
}

function makeChat(settings: Settings, modelId: string): Chat {
  const now = Date.now()
  return {
    id: uid(),
    title: 'New chat',
    modelId,
    systemPrompt: settings.systemPrompt,
    params: defaultParams(settings),
    messages: [],
    createdAt: now,
    updatedAt: now,
  }
}

function makeDemoChat(settings: Settings): Chat {
  const now = Date.now()
  return {
    id: DEMO_CHAT_ID,
    title: 'Private launch note',
    modelId: 'smollm2-360m-q4',
    systemPrompt: settings.systemPrompt,
    params: defaultParams(settings),
    messages: [
      {
        id: 'demo-1',
        role: 'user',
        content: 'We need a private AI note for the launch. No cloud, no accounts. What can LocalMind do?',
        createdAt: now - 180_000,
      },
      {
        id: 'demo-2',
        role: 'assistant',
        modelId: 'smollm2-360m-q4',
        content:
          '**LocalMind runs entirely on this device.** Here is a launch note you can paste into the deck:\n\n> LocalMind is a private AI workspace that runs on the device you already own. No account. No API key. No upload.\n\n- **Private by architecture** — prompts, replies, settings and model files stay local.\n- **Useful offline** — the model is downloaded once, then inference runs on the CPU.\n- **Honest economics** — no per-token bill, no seat minimum, no data leaving the room.\n\n_Works on Android, iOS and the web from the same codebase._',
        createdAt: now - 176_000,
        stats: { tokens: 96, ms: 2840, tps: 33.8, firstTokenMs: 410 },
      },
      {
        id: 'demo-3',
        role: 'user',
        content: 'What exactly stays on my phone?',
        createdAt: now - 96_000,
      },
      {
        id: 'demo-4',
        role: 'assistant',
        modelId: 'smollm2-360m-q4',
        reasoning:
          'The question is about data boundaries. I should answer with the concrete storage locations and avoid implying that the app makes any network calls after the model is downloaded.',
        content:
          'Everything that matters:\n\n| Data | Where it lives |\n| --- | --- |\n| Chats and settings | Local app storage |\n| Model weights | The app\u2019s private model folder |\n| Downloads | Your device\u2019s filesystem |\n\nThere are **no accounts and no telemetry**. On the web, model files are cached by the browser; on Android and iOS they live in the app sandbox. The only network call is the model download you start yourself.',
        createdAt: now - 92_000,
        stats: { tokens: 118, ms: 3120, tps: 37.8, firstTokenMs: 360 },
      },
    ],
    createdAt: now - 180_000,
    updatedAt: now - 92_000,
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

function parseGgufUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim())
    if (url.protocol !== 'https:' || !url.pathname.toLowerCase().endsWith('.gguf')) return null
    url.hash = ''
    return url
  } catch {
    return null
  }
}

function fileNameFromUrl(url: URL): string {
  const raw = url.pathname.split('/').pop() ?? 'model.gguf'
  try {
    return safeFileName(decodeURIComponent(raw))
  } catch {
    return safeFileName(raw)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validEnum<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

function validNumber(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : undefined
}

function validText(value: unknown, max: number): string | undefined {
  return typeof value === 'string' ? value.slice(0, max) : undefined
}

function validTime(value: unknown): number {
  const earliest = Date.UTC(2020, 0, 1)
  return typeof value === 'number' && Number.isFinite(value) && value >= earliest ? value : Date.now()
}

function sanitizeParams(value: unknown, fallback: GenParams): GenParams {
  const params = isRecord(value) ? value : {}
  return {
    temperature: validNumber(params.temperature, 0, 2) ?? fallback.temperature,
    topP: validNumber(params.topP, 0, 1) ?? fallback.topP,
    topK: validNumber(params.topK, 0, 200) ?? fallback.topK,
    repeatPenalty: validNumber(params.repeatPenalty, 0.5, 2) ?? fallback.repeatPenalty,
    maxTokens: Math.round(validNumber(params.maxTokens, 32, 8192) ?? fallback.maxTokens),
    contextLength: Math.round(validNumber(params.contextLength, 512, 262144) ?? fallback.contextLength),
  }
}

function sanitizeStats(value: unknown): NonNullable<Message['stats']> | undefined {
  if (!isRecord(value)) return undefined
  const tokens = validNumber(value.tokens, 0, 1e9)
  const ms = validNumber(value.ms, 0, 1e9)
  const tps = validNumber(value.tps, 0, 1e6)
  const firstTokenMs = validNumber(value.firstTokenMs, 0, 1e9)
  if (tokens == null || ms == null || tps == null || firstTokenMs == null) return undefined
  return { tokens: Math.round(tokens), ms: Math.round(ms), tps, firstTokenMs: Math.round(firstTokenMs), estimated: value.estimated === true }
}

function sanitizeMessage(value: unknown): Message | null {
  if (!isRecord(value)) return null
  const id = validText(value.id, 128)
  const role = validEnum(value.role, ['system', 'user', 'assistant'] as const)
  if (!id || !role) return null
  const content = validText(value.content, 1_000_000) ?? ''
  const reasoning = validText(value.reasoning, 1_000_000)
  if (!content.trim() && !(reasoning ?? '').trim() && value.error !== true) return null
  const modelId = validText(value.modelId, 200)
  const stats = sanitizeStats(value.stats)
  return {
    id,
    role,
    content,
    ...(reasoning ? { reasoning } : {}),
    createdAt: validTime(value.createdAt),
    ...(value.error === true ? { error: true } : {}),
    ...(value.stopped === true ? { stopped: true } : {}),
    ...(stats ? { stats } : {}),
    ...(modelId ? { modelId } : {}),
  }
}

function sanitizeChat(value: unknown, fallback: GenParams): Chat | null {
  if (!isRecord(value)) return null
  const id = validText(value.id, 128)
  const modelId = validText(value.modelId, 200)
  if (!id || !modelId) return null
  const messages = Array.isArray(value.messages)
    ? value.messages.slice(0, 5000).map(sanitizeMessage).filter((message): message is Message => message !== null)
    : []
  const title = (validText(value.title, 200) ?? '').trim() || 'Imported chat'
  return {
    id,
    title,
    modelId,
    systemPrompt: validText(value.systemPrompt, 20_000) ?? '',
    params: sanitizeParams(value.params, fallback),
    messages,
    createdAt: validTime(value.createdAt),
    updatedAt: validTime(value.updatedAt),
  }
}

function sanitizeCustomModel(value: unknown): ModelDef | null {
  if (!isRecord(value)) return null
  const id = validText(value.id, 128)
  if (!id?.startsWith('custom-')) return null
  const parsed = parseGgufUrl(typeof value.url === 'string' ? value.url : '')
  if (!parsed) return null
  const sizeBytes = Math.round(validNumber(value.sizeBytes, 0, 20 * 1024 ** 3) ?? 0)
  return {
    id,
    name: (validText(value.name, 120) ?? '').trim() || guessNameFromUrl(parsed.href),
    vendor: (validText(value.vendor, 80) ?? '').trim() || 'Custom',
    description: validText(value.description, 500) ?? 'A GGUF model you added by direct link.',
    license: validText(value.license, 120) ?? 'Check the model card',
    licenseUrl: validText(value.licenseUrl, 500) ?? parsed.href,
    url: parsed.href,
    fileName: fileNameFromUrl(parsed),
    sizeBytes,
    quant: validText(value.quant, 40) ?? 'GGUF',
    contextTrain: Math.round(validNumber(value.contextTrain, 1024, 1_000_000) ?? 8192),
    layers: Math.round(validNumber(value.layers, 0, 1000) ?? 0),
    kvHeads: Math.round(validNumber(value.kvHeads, 0, 256) ?? 0),
    headDim: Math.round(validNumber(value.headDim, 0, 1024) ?? 0),
    minRamGB: Math.round(validNumber(value.minRamGB, 1, 512) ?? Math.max(1, Math.ceil(sizeBytes / 1024 ** 3) + 1)),
    speed: Math.round(validNumber(value.speed, 1, 5) ?? 3),
    tags: Array.isArray(value.tags)
      ? value.tags.slice(0, 10).map((tag) => validText(tag, 30)).filter((tag): tag is string => Boolean(tag))
      : ['Custom'],
    note: validText(value.note, 500),
  }
}

function sanitizeSettingsPatch(value: Record<string, unknown>): Partial<Settings> {
  const patch: Partial<Settings> = {}
  const theme = validEnum(value.theme, ['system', 'light', 'dark'] as const)
  const accent = validEnum(value.accent, ['amber', 'teal', 'plum', 'blue'] as const)
  const fontScale = validEnum(value.fontScale, ['s', 'm', 'l'] as const)
  const deviceRamGB = validNumber(value.deviceRamGB, 1, 64)
  const threads = validNumber(value.threads, 1, 32)
  const defaultContext = validNumber(value.defaultContext, 512, 262144)
  const defaultMaxTokens = validNumber(value.defaultMaxTokens, 32, 8192)
  const temperature = validNumber(value.temperature, 0, 2)
  const topP = validNumber(value.topP, 0, 1)
  const topK = validNumber(value.topK, 0, 200)
  const repeatPenalty = validNumber(value.repeatPenalty, 0.5, 2)
  const systemPrompt = validText(value.systemPrompt, 20_000)
  if (theme) patch.theme = theme
  if (accent) patch.accent = accent
  if (fontScale) patch.fontScale = fontScale
  if (deviceRamGB != null) patch.deviceRamGB = Math.round(deviceRamGB)
  if (threads != null) patch.threads = Math.round(threads)
  if (defaultContext != null) patch.defaultContext = Math.round(defaultContext)
  if (defaultMaxTokens != null) patch.defaultMaxTokens = Math.round(defaultMaxTokens)
  if (temperature != null) patch.temperature = temperature
  if (topP != null) patch.topP = topP
  if (topK != null) patch.topK = Math.round(topK)
  if (repeatPenalty != null) patch.repeatPenalty = repeatPenalty
  if (systemPrompt != null) patch.systemPrompt = systemPrompt
  if (typeof value.onboarded === 'boolean') patch.onboarded = value.onboarded
  return patch
}

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  demo: isDemoSession,
  chats: [],
  installed: [],
  customModels: [],
  settings: DEFAULT_SETTINGS,
  device: { platform: 'web', model: 'Browser', osVersion: '', ramGB: 8, ramSource: 'default' },
  engineStatus: { loadedModelId: null, loadingModelId: null, loadProgress: null, lastTps: null, error: null },
  downloads: {},
  view: 'chat',
  activeChatId: '',
  sidebarOpen: false,
  panelOpen: false,
  generatingChatId: null,
  stopping: false,
  toast: null,

  init: async () => {
    if (get().ready || initializing) return
    initializing = true
    try {
      let settings = await readSettings()
      if (isDemoSession) settings = { ...settings, onboarded: true, theme: 'dark' }
      const platform = Capacitor.getPlatform() as DeviceState['platform']
      let installed = await db.installed.toArray()
      let removedModels = 0
      if (platform !== 'web') {
        const checked = await Promise.all(
          installed.map(async (record) => {
            if (record.location !== 'native' || !record.storagePath) return record
            const size = await engine.nativeFileSize(record.storagePath)
            const valid = size != null && size > 0 && (record.sizeBytes <= 0 || size === record.sizeBytes)
            if (valid) return record
            removedModels += 1
            await db.installed.delete(record.modelId).catch(() => undefined)
            return null
          }),
        )
        installed = checked.filter((record): record is InstalledModel => record !== null)
        await engine.cleanupModelFiles(
          installed.flatMap((record) => (record.storagePath ? [record.storagePath] : [])),
        )
      }
      const customModels = ((await db.meta.get('customModels'))?.value as ModelDef[] | undefined) ?? []
      const chats = await db.chats.orderBy('updatedAt').reverse().toArray()
      for (const chat of chats) {
        chat.messages = chat.messages.filter(
          (message) => message.content.trim().length > 0 || (message.reasoning ?? '').trim().length > 0 || message.error,
        )
      }

      let modelName = 'Browser'
      let osVersion = ''
      try {
        const info = await Device.getInfo()
        modelName = info.model || modelName
        osVersion = info.osVersion || ''
      } catch {
        // Device info is best-effort.
      }

      const browserMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
      let ramGB = settings.deviceRamGB
      let ramSource: DeviceState['ramSource'] = 'default'
      if (!settings.onboarded && browserMemory && browserMemory > 0) {
        ramGB = clamp(browserMemory, 1, 32)
        ramSource = 'browser'
        settings.deviceRamGB = ramGB
        await writeSettings(settings)
      }

      let nextChats = chats
      if (isDemoSession) {
        const existing = await db.chats.get(DEMO_CHAT_ID)
        const demoChat = existing ?? makeDemoChat(settings)
        if (!existing) await db.chats.put(demoChat)
        nextChats = [demoChat, ...chats.filter((chat) => chat.id !== DEMO_CHAT_ID)]
      } else if (nextChats.length === 0) {
        const modelId = installed[0]?.modelId ?? recommendedModel(ramGB).id
        const chat = makeChat(settings, modelId)
        await db.chats.put(chat)
        nextChats = [chat]
      }

      const nextView: View =
        isDemoSession && demoParam === 'models'
          ? 'models'
          : isDemoSession && demoParam === 'settings'
            ? 'settings'
            : 'chat'

      void navigator.storage?.persist?.().catch(() => undefined)

      set({
        ready: true,
        demo: isDemoSession,
        settings,
        installed,
        customModels,
        chats: nextChats,
        activeChatId: nextChats[0]?.id ?? '',
        view: nextView,
        panelOpen: isDemoSession && demoParam === 'context',
        device: { platform, model: modelName, osVersion, ramGB, ramSource },
        engineStatus: { ...get().engineStatus, loadedModelId: engine.loadedModelId },
      })
      if (removedModels > 0) {
        get().toastMessage('A downloaded model was removed by the system. Download it again.', 'info')
      }
    } finally {
      initializing = false
    }
  },

  toastMessage: (message, kind = 'info') => {
    const id = Date.now() + Math.random()
    set({ toast: { id, message, kind } })
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, 3800)
  },

  closeToast: () => set({ toast: null }),
  setView: (view) => set({ view }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setPanelOpen: (panelOpen) => set({ panelOpen }),

  setSettings: (patch) => {
    const settings = { ...get().settings, ...patch }
    set({ settings })
    if (patch.deviceRamGB != null) {
      set((state) => ({ device: { ...state.device, ramGB: settings.deviceRamGB, ramSource: 'user' } }))
    }
    void writeSettings(settings)
  },

  setDeviceRam: (ramGB) => {
    const value = clamp(Math.round(ramGB), 1, 64)
    get().setSettings({ deviceRamGB: value })
  },

  resolveModel: (id) => {
    const { customModels, installed } = get()
    return (
      installed.find((entry) => entry.modelId === id)?.model ??
      customModels.find((model) => model.id === id) ??
      CATALOG.find((model) => model.id === id) ??
      undefined
    )
  },

  newChat: async () => {
    const { settings, installed, engineStatus, device } = get()
    const modelId = engineStatus.loadedModelId ?? installed[0]?.modelId ?? recommendedModel(device.ramGB).id
    const chat = makeChat(settings, modelId)
    await db.chats.put(chat)
    set((state) => ({
      chats: [chat, ...state.chats],
      activeChatId: chat.id,
      view: 'chat',
      sidebarOpen: false,
    }))
  },

  selectChat: (id) => set({ activeChatId: id, view: 'chat', sidebarOpen: false }),

  deleteChat: async (id) => {
    const deletingActiveReply = get().generatingChatId === id
    if (deletingActiveReply) {
      await engine.stop()
      await waitForCompletion()
    }
    await flushChatWrites()
    await db.chats.delete(id)
    const chats = get().chats.filter((chat) => chat.id !== id)
    let activeChatId = get().activeChatId
    if (activeChatId === id) activeChatId = chats[0]?.id ?? ''
    set(deletingActiveReply ? { chats, activeChatId, generatingChatId: null, stopping: false } : { chats, activeChatId })
    if (!activeChatId) await get().newChat()
  },

  renameChat: (id, title) => {
    const clean = title.trim() || 'Untitled chat'
    set((state) => ({
      chats: state.chats.map((chat) => (chat.id === id ? { ...chat, title: clean, updatedAt: Date.now() } : chat)),
    }))
    const chat = get().chats.find((entry) => entry.id === id)
    if (chat) persistChat(chat)
  },

  updateChatModel: (id, modelId) => {
    if (get().generatingChatId === id) return
    set((state) => ({
      chats: state.chats.map((chat) => (chat.id === id ? { ...chat, modelId, updatedAt: Date.now() } : chat)),
    }))
    const chat = get().chats.find((entry) => entry.id === id)
    if (chat) persistChat(chat)
  },

  updateChatParams: (id, patch) => {
    set((state) => ({
      chats: state.chats.map((chat) =>
        chat.id === id ? { ...chat, params: { ...chat.params, ...patch }, updatedAt: Date.now() } : chat,
      ),
    }))
    const chat = get().chats.find((entry) => entry.id === id)
    if (chat) persistChat(chat)
  },

  updateChatSystemPrompt: (id, prompt) => {
    set((state) => ({
      chats: state.chats.map((chat) =>
        chat.id === id ? { ...chat, systemPrompt: prompt, updatedAt: Date.now() } : chat,
      ),
    }))
    const chat = get().chats.find((entry) => entry.id === id)
    if (chat) persistChat(chat)
  },

  send: async (text) => {
    const clean = text.trim()
    if (!clean || get().generatingChatId) return
    if (get().engineStatus.loadingModelId) {
      get().toastMessage('The model is still loading. Try again in a moment.', 'info')
      return
    }
    const chat = get().chats.find((entry) => entry.id === get().activeChatId)
    if (!chat) return
    const model = get().resolveModel(chat.modelId)
    const record = get().installed.find((entry) => entry.modelId === chat.modelId)
    if (!model) {
      get().toastMessage('Choose a model first.', 'error')
      set({ view: 'models' })
      return
    }
    if (!record) {
      get().toastMessage(`${model.name} is not downloaded yet.`, 'error')
      set({ view: 'models' })
      return
    }

    const now = Date.now()
    const userMessage: Message = { id: uid(), role: 'user', content: clean, createdAt: now }
    const assistant: Message = {
      id: uid(),
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      modelId: model.id,
    }
    const title = chat.messages.some((message) => message.role === 'user') ? chat.title : titleFrom(clean)
    const updated: Chat = {
      ...chat,
      title,
      messages: [...chat.messages, userMessage, assistant],
      updatedAt: now,
    }
    set((state) => ({
      chats: state.chats.map((entry) => (entry.id === chat.id ? updated : entry)),
      generatingChatId: chat.id,
      stopping: false,
      engineStatus: { ...state.engineStatus, error: null },
    }))
    persistChat(updated)
    await trackCompletion(get().runCompletion(chat.id, assistant.id))
  },

  stop: async () => {
    if (!get().generatingChatId) return
    set({ stopping: true })
    await engine.stop()
  },

  regenerate: async () => {
    if (get().generatingChatId) return
    if (get().engineStatus.loadingModelId) {
      get().toastMessage('The model is still loading. Try again in a moment.', 'info')
      return
    }
    const chat = get().chats.find((entry) => entry.id === get().activeChatId)
    if (!chat) return
    const model = get().resolveModel(chat.modelId)
    const record = get().installed.find((entry) => entry.modelId === chat.modelId)
    if (!model || !record) {
      get().toastMessage('Download a model before regenerating.', 'error')
      set({ view: 'models' })
      return
    }
    let lastUser = -1
    for (let index = chat.messages.length - 1; index >= 0; index -= 1) {
      if (chat.messages[index]?.role === 'user') {
        lastUser = index
        break
      }
    }
    if (lastUser === -1) return
    const assistant: Message = {
      id: uid(),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      modelId: model.id,
    }
    const updated: Chat = {
      ...chat,
      messages: [...chat.messages.slice(0, lastUser + 1), assistant],
      updatedAt: Date.now(),
    }
    set((state) => ({
      chats: state.chats.map((entry) => (entry.id === chat.id ? updated : entry)),
      generatingChatId: chat.id,
      stopping: false,
      engineStatus: { ...state.engineStatus, error: null },
    }))
    persistChat(updated)
    await trackCompletion(get().runCompletion(chat.id, assistant.id))
  },

  runCompletion: async (chatId, assistantId) => {
    const state = get()
    const chat = state.chats.find((entry) => entry.id === chatId)
    if (!chat) {
      set({ generatingChatId: null, stopping: false })
      return
    }
    const model = state.resolveModel(chat.modelId)
    const record = state.installed.find((entry) => entry.modelId === chat.modelId)
    if (!model || !record) {
      get().toastMessage('The model for this chat is missing.', 'error')
      set({ generatingChatId: null, stopping: false })
      return
    }

    const loadContext = Math.min(chat.params.contextLength, model.contextTrain || chat.params.contextLength)

    const updateAssistant = (patch: Partial<Message>) => {
      set((current) => ({
        chats: current.chats.map((entry) =>
          entry.id === chatId
            ? {
                ...entry,
                messages: entry.messages.map((message) =>
                  message.id === assistantId ? { ...message, ...patch } : message,
                ),
              }
            : entry,
        ),
      }))
    }

    let raw = ''
    let extraReasoning = ''
    let lastFlush = 0
    let loadThrottle = 0

    try {
      if (engine.loadedModelId !== model.id || (engine.loadedContext ?? 0) < loadContext) {
        set((current) => ({
          engineStatus: {
            ...current.engineStatus,
            loadingModelId: model.id,
            loadProgress: 0,
            error: null,
          },
        }))
        await engine.load(model, record, {
          threads: get().settings.threads,
          contextLength: loadContext,
          onProgress: (loaded, total) => {
            const now = Date.now()
            if (now - loadThrottle < 120 && total > 0 && loaded < total) return
            loadThrottle = now
            const ratio = total > 0 ? clamp(loaded / total, 0, 1) : 0
            set((current) => ({
              engineStatus: { ...current.engineStatus, loadProgress: ratio },
            }))
          },
        })
        set((current) => ({
          engineStatus: {
            ...current.engineStatus,
            loadedModelId: engine.loadedModelId,
            loadingModelId: null,
            loadProgress: null,
            error: null,
          },
        }))
      }

      const currentChat = get().chats.find((entry) => entry.id === chatId)
      if (!currentChat) throw new Error('This chat was deleted.')
      const contextLength = Math.min(
        currentChat.params.contextLength,
        model.contextTrain || currentChat.params.contextLength,
      )
      const prompt = buildPrompt(
        currentChat.messages,
        currentChat.systemPrompt || get().settings.systemPrompt,
        contextLength,
        currentChat.params.maxTokens,
      )
      if (prompt.trimmed) get().toastMessage('Trimmed older messages to fit the context window.', 'info')

      const onDelta = (delta: Delta) => {
        if (delta.text) raw += delta.text
        if (delta.reasoning) extraReasoning += delta.reasoning
        const now = performance.now()
        if (now - lastFlush < 55) return
        lastFlush = now
        const split = splitThink(raw)
        updateAssistant({ content: split.content, reasoning: (extraReasoning || split.reasoning) || undefined })
      }

      const result = await engine.chat(
        {
          messages: prompt.messages,
          temperature: currentChat.params.temperature,
          topP: currentChat.params.topP,
          topK: currentChat.params.topK,
          repeatPenalty: currentChat.params.repeatPenalty,
          maxTokens: currentChat.params.maxTokens,
          contextLength,
        },
        onDelta,
      )

      const split = splitThink(result.content || raw)
      const content = split.content.trim()
      const reasoning = (result.reasoning || extraReasoning || split.reasoning).trim()
      if (!content && !reasoning) {
        updateAssistant({
          error: true,
          content: 'The model returned an empty response. Try again or pick another model.',
        })
      } else {
        updateAssistant({
          content,
          reasoning: reasoning || undefined,
          stopped: result.stopped || undefined,
          stats: result.stats,
          error: false,
        })
      }
      set((current) => ({
        engineStatus: {
          ...current.engineStatus,
          lastTps: result.stats.tps,
          loadedModelId: engine.loadedModelId,
        },
      }))
    } catch (error) {
      const message = errorMessage(error)
      updateAssistant({
        error: true,
        content: `Could not complete the reply.\n\n${message}`,
      })
      set((current) => ({
        engineStatus: { ...current.engineStatus, error: message, loadingModelId: null, loadProgress: null },
      }))
      get().toastMessage(message, 'error')
    } finally {
      const finalChat = get().chats.find((entry) => entry.id === chatId)
      if (finalChat) {
        finalChat.updatedAt = Date.now()
        persistChat(finalChat)
      }
      set({ generatingChatId: null, stopping: false })
    }
  },

  installModel: async (model) => {
    if (get().generatingChatId) {
      get().toastMessage('Wait for the current reply to finish.', 'info')
      return
    }
    if (get().engineStatus.loadingModelId) {
      get().toastMessage('Wait for the current model to finish loading.', 'info')
      return
    }
    if (get().installed.some((entry) => entry.modelId === model.id)) {
      await get().activateModel(model.id)
      return
    }
    if (get().downloads[model.id]?.status === 'downloading') return
    if (Object.values(get().downloads).some((download) => download.status === 'downloading')) {
      get().toastMessage('Wait for the current download to finish.', 'info')
      return
    }

    set((current) => ({
      downloads: {
        ...current.downloads,
        [model.id]: { loaded: 0, total: model.sizeBytes, status: 'downloading' },
      },
    }))

    if (engine.kind === 'native') {
      try {
        const result = await engine.downloadNative(model, (loaded, total) => {
          set((current) => ({
            downloads: {
              ...current.downloads,
              [model.id]: { loaded, total: total > 0 ? total : model.sizeBytes, status: 'downloading' },
            },
          }))
        })
        const record: InstalledModel = {
          modelId: model.id,
          model,
          url: model.url,
          fileName: model.fileName,
          sizeBytes: result.sizeBytes,
          path: result.path,
          storagePath: result.storagePath,
          installedAt: Date.now(),
          location: 'native',
        }
        await db.installed.put(record)
        set((current) => ({
          installed: [...current.installed.filter((entry) => entry.modelId !== model.id), record],
          downloads: {
            ...current.downloads,
            [model.id]: { loaded: result.sizeBytes, total: result.sizeBytes, status: 'done' },
          },
        }))
        get().toastMessage(`${model.name} downloaded. Tap Use to load it.`, 'success')
      } catch (error) {
        set((current) => ({
          downloads: {
            ...current.downloads,
            [model.id]: { loaded: 0, total: model.sizeBytes, status: 'error', error: errorMessage(error) },
          },
        }))
        get().toastMessage(`Download failed: ${errorMessage(error)}`, 'error')
      }
      return
    }

    const provisional: InstalledModel = {
      modelId: model.id,
      model,
      url: model.url,
      fileName: model.fileName,
      sizeBytes: model.sizeBytes,
      installedAt: Date.now(),
      location: 'web',
    }
    set((current) => ({
      installed: [...current.installed.filter((entry) => entry.modelId !== model.id), provisional],
    }))
    try {
      await get().activateModel(model.id, true)
      const storedRecord = get().installed.find((entry) => entry.modelId === model.id)
      if (storedRecord) await db.installed.put(storedRecord)
      set((current) => ({
        downloads: {
          ...current.downloads,
          [model.id]: {
            loaded: storedRecord?.sizeBytes ?? model.sizeBytes,
            total: storedRecord?.sizeBytes ?? model.sizeBytes,
            status: 'done',
          },
        },
      }))
      get().toastMessage(`${model.name} is ready.`, 'success')
    } catch (error) {
      await db.installed.delete(model.id).catch(() => undefined)
      set((current) => ({
        installed: current.installed.filter((entry) => entry.modelId !== model.id),
        downloads: {
          ...current.downloads,
          [model.id]: { loaded: 0, total: model.sizeBytes, status: 'error', error: errorMessage(error) },
        },
      }))
      get().toastMessage(`Could not load ${model.name}: ${errorMessage(error)}`, 'error')
    }
  },

  activateModel: async (modelId, silent = false) => {
    const model = get().resolveModel(modelId)
    const record = get().installed.find((entry) => entry.modelId === modelId)
    if (!model || !record) {
      if (!silent) get().toastMessage('Download the model first.', 'error')
      return
    }
    if (get().generatingChatId) {
      if (!silent) get().toastMessage('Wait for the current reply to finish.', 'info')
      return
    }
    if (get().engineStatus.loadingModelId) {
      if (!silent) get().toastMessage('Wait for the current model to finish loading.', 'info')
      return
    }
    const chat = get().chats.find((entry) => entry.id === get().activeChatId)
    if (chat && chat.modelId !== modelId) get().updateChatModel(chat.id, modelId)
    if (!silent) set({ view: 'chat' })
    const requestedContext = chat?.params.contextLength ?? get().settings.defaultContext
    const contextLength = Math.min(requestedContext, model.contextTrain || requestedContext)
    let actualTotal = record.sizeBytes
    try {
      set((current) => ({
        engineStatus: { ...current.engineStatus, loadingModelId: modelId, loadProgress: 0, error: null },
      }))
      await engine.load(model, record, {
        threads: get().settings.threads,
        contextLength,
        onProgress: (loaded, total) => {
          if (total > 0) actualTotal = total
          const ratio = total > 0 ? clamp(loaded / total, 0, 1) : 0
          set((current) => ({
            engineStatus: { ...current.engineStatus, loadProgress: ratio },
            downloads: {
              ...current.downloads,
              [modelId]: { loaded, total: total > 0 ? total : model.sizeBytes, status: 'downloading' },
            },
          }))
        },
      })
      let updatedRecord = record
      if (actualTotal > 0 && actualTotal !== record.sizeBytes) {
        updatedRecord = { ...record, sizeBytes: actualTotal, model: { ...record.model, sizeBytes: actualTotal } }
        await db.installed.put(updatedRecord)
        if (get().customModels.some((entry) => entry.id === modelId)) {
          const customModels = get().customModels.map((entry) =>
            entry.id === modelId ? { ...entry, sizeBytes: actualTotal } : entry,
          )
          await db.meta.put({ key: 'customModels', value: customModels })
          set({ customModels })
        }
      }
      set((current) => ({
        engineStatus: {
          ...current.engineStatus,
          loadedModelId: engine.loadedModelId,
          loadingModelId: null,
          loadProgress: null,
          error: null,
        },
        installed: current.installed.map((entry) => (entry.modelId === modelId ? updatedRecord : entry)),
        downloads: {
          ...current.downloads,
          [modelId]: { loaded: actualTotal, total: actualTotal, status: 'done' },
        },
      }))
      if (!silent) get().toastMessage(`${model.name} is ready.`, 'success')
    } catch (error) {
      set((current) => {
        const downloads = { ...current.downloads }
        delete downloads[modelId]
        return {
          engineStatus: {
            ...current.engineStatus,
            loadingModelId: null,
            loadProgress: null,
            error: errorMessage(error),
          },
          downloads,
        }
      })
      if (!silent) get().toastMessage(errorMessage(error), 'error')
      throw error
    }
  },

  deleteModel: async (modelId) => {
    if (get().generatingChatId) {
      get().toastMessage('Wait for the current reply to finish.', 'info')
      return
    }
    if (get().engineStatus.loadingModelId) {
      get().toastMessage('Wait for the current model to finish loading.', 'info')
      return
    }
    const record = get().installed.find((entry) => entry.modelId === modelId)
    if (engine.loadedModelId === modelId) await engine.unload()
    const fallbackModelId =
      get().installed.find((entry) => entry.modelId !== modelId)?.modelId ??
      recommendedModel(get().device.ramGB).id
    const reassigned = new Map(
      get()
        .chats.filter((chat) => chat.modelId === modelId)
        .map((chat) => [chat.id, { ...chat, modelId: fallbackModelId, updatedAt: Date.now() }]),
    )
    if (record) {
      if (record.location === 'native' && record.storagePath) {
        await engine.deleteNativeFile(record.storagePath)
      } else if (record.location === 'web') {
        await engine.deleteWebModel(record.url).catch(() => undefined)
      }
      await db.installed.delete(modelId)
    }
    set((current) => {
      const downloads = { ...current.downloads }
      delete downloads[modelId]
      return {
        chats: current.chats.map((chat) => reassigned.get(chat.id) ?? chat),
        installed: current.installed.filter((entry) => entry.modelId !== modelId),
        downloads,
        engineStatus: {
          ...current.engineStatus,
          loadedModelId: engine.loadedModelId,
          lastTps: engine.loadedModelId ? current.engineStatus.lastTps : null,
        },
      }
    })
    for (const chat of reassigned.values()) persistChat(chat)
    get().toastMessage('Model removed from this device.', 'success')
  },

  addCustomModel: async (url, name) => {
    const parsed = parseGgufUrl(url)
    if (!parsed) {
      get().toastMessage('Enter a direct https:// link to a .gguf file.', 'error')
      return false
    }
    const clean = parsed.href
    if ([...get().customModels, ...get().installed.map((entry) => entry.model)].some((model) => model.url === clean)) {
      get().toastMessage('That model is already in your list.', 'info')
      return false
    }
    let sizeBytes = 0
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 10000)
    try {
      const response = await fetch(clean, { method: 'HEAD', signal: controller.signal })
      const length = Number(response.headers.get('content-length'))
      if (Number.isFinite(length) && length > 0) sizeBytes = length
    } catch {
      // Some hosts do not expose Content-Length via CORS.
    } finally {
      window.clearTimeout(timer)
    }
    const fileName = fileNameFromUrl(parsed)
    const quant = fileName.match(/Q\d(?:_[A-Z0-9]+)*/i)?.[0]?.toUpperCase() ?? 'GGUF'
    const model: ModelDef = {
      id: `custom-${uid()}`,
      name: name?.trim() || guessNameFromUrl(clean),
      vendor: 'Custom',
      description: 'A GGUF model you added by direct link. It is downloaded once and runs entirely on this device.',
      license: 'Check the model card',
      licenseUrl: clean,
      url: clean,
      fileName,
      sizeBytes,
      quant,
      contextTrain: 8192,
      layers: 0,
      kvHeads: 0,
      headDim: 0,
      minRamGB: Math.max(1, Math.ceil(sizeBytes / 1024 ** 3) + 1),
      speed: 3,
      tags: ['Custom'],
      note: 'Fit estimates use the file size until the model is downloaded.',
    }
    const customModels = [...get().customModels, model]
    await db.meta.put({ key: 'customModels', value: customModels })
    set({ customModels })
    get().toastMessage('Custom model added. Download it to start chatting.', 'success')
    return true
  },

  removeCustomModel: async (modelId) => {
    if (get().installed.some((entry) => entry.modelId === modelId)) await get().deleteModel(modelId)
    const customModels = get().customModels.filter((model) => model.id !== modelId)
    await db.meta.put({ key: 'customModels', value: customModels })
    set({ customModels })
  },

  exportData: () => {
    const payload = {
      app: 'localmind',
      version: 1,
      exportedAt: new Date().toISOString(),
      chats: get().chats,
      settings: get().settings,
      customModels: get().customModels,
    }
    const stamp = new Date().toISOString().slice(0, 10)
    void saveTextFile(`localmind-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json')
      .then(() => get().toastMessage('Exported chats and settings.', 'success'))
      .catch((error) => get().toastMessage(`Export failed: ${errorMessage(error)}`, 'error'))
  },

  importData: async (file) => {
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('That backup is larger than 20 MB.')
      const raw = JSON.parse(await file.text()) as unknown
      if (!isRecord(raw)) throw new Error('That file is not a LocalMind backup.')
      const fallback = defaultParams(get().settings)
      const chatMap = new Map<string, Chat>()
      if (Array.isArray(raw.chats)) {
        for (const value of raw.chats.slice(0, 2000)) {
          const chat = sanitizeChat(value, fallback)
          if (chat) chatMap.set(chat.id, chat)
        }
      }
      const importedModels = new Map<string, ModelDef>()
      if (Array.isArray(raw.customModels)) {
        for (const value of raw.customModels.slice(0, 100)) {
          const model = sanitizeCustomModel(value)
          if (model) importedModels.set(model.id, model)
        }
      }
      const settingsPatch = isRecord(raw.settings) ? sanitizeSettingsPatch(raw.settings) : {}
      const hasSettings = Object.keys(settingsPatch).length > 0
      const chats = [...chatMap.values()]
      if (chats.length === 0 && importedModels.size === 0 && !hasSettings) {
        throw new Error('No valid chats, models or settings found in this file.')
      }
      for (const chat of chats) await db.chats.put(chat)
      const mergedModels = [...get().customModels]
      let addedModels = 0
      for (const model of importedModels.values()) {
        if (mergedModels.length >= 50) break
        if (mergedModels.some((entry) => entry.id === model.id || entry.url === model.url)) continue
        mergedModels.push(model)
        addedModels += 1
      }
      if (addedModels > 0) await db.meta.put({ key: 'customModels', value: mergedModels })
      const allChats = await db.chats.orderBy('updatedAt').reverse().toArray()
      set((current) => ({
        chats: allChats,
        customModels: mergedModels,
        activeChatId: allChats[0]?.id ?? current.activeChatId,
      }))
      if (hasSettings) get().setSettings(settingsPatch)
      const parts = [`${chats.length} chats`]
      if (addedModels > 0) parts.push(`${addedModels} models`)
      if (hasSettings) parts.push('settings')
      get().toastMessage(`Imported ${parts.join(', ')}.`, 'success')
    } catch (error) {
      get().toastMessage(`Import failed: ${errorMessage(error)}`, 'error')
    }
  },

  exportChat: (chatId) => {
    const chat = get().chats.find((entry) => entry.id === chatId)
    if (!chat) return
    const model = get().resolveModel(chat.modelId)
    const lines = [
      `# ${chat.title}`,
      '',
      `- Model: ${model?.name ?? chat.modelId}`,
      `- Created: ${new Date(chat.createdAt).toISOString()}`,
      `- Exported: ${new Date().toISOString()}`,
      '',
    ]
    for (const message of chat.messages) {
      if (!message.content.trim() && !message.reasoning) continue
      lines.push(`## ${message.role === 'user' ? 'You' : 'LocalMind'}`, '')
      if (message.reasoning) {
        lines.push('<details><summary>Thinking</summary>', '', message.reasoning, '', '</details>', '')
      }
      lines.push(message.content, '')
    }
    void saveTextFile(`${safeFileName(chat.title)}.md`, lines.join('\n'), 'text/markdown;charset=utf-8')
      .then(() => get().toastMessage('Chat exported.', 'success'))
      .catch((error) => get().toastMessage(`Export failed: ${errorMessage(error)}`, 'error'))
  },

  clearChats: async () => {
    if (get().generatingChatId) {
      await engine.stop()
      await waitForCompletion()
    }
    await flushChatWrites()
    await db.chats.clear()
    set({ chats: [], activeChatId: '', generatingChatId: null, stopping: false })
    await get().newChat()
    get().toastMessage('All chats deleted.', 'success')
  },

  clearModels: async () => {
    if (get().generatingChatId) {
      get().toastMessage('Wait for the current reply to finish.', 'info')
      return
    }
    if (get().engineStatus.loadingModelId) {
      get().toastMessage('Wait for the current model to finish loading.', 'info')
      return
    }
    set({ stopping: false })
    await engine.unload()
    for (const record of get().installed) {
      if (record.location === 'native' && record.storagePath) await engine.deleteNativeFile(record.storagePath)
    }
    if (engine.kind === 'web') await engine.clearWebCache().catch(() => undefined)
    await db.installed.clear()
    set({
      installed: [],
      downloads: {},
      engineStatus: { loadedModelId: null, loadingModelId: null, loadProgress: null, lastTps: null, error: null },
    })
    get().toastMessage('Model cache cleared.', 'success')
  },

  resetApp: async () => {
    if (get().generatingChatId) {
      await engine.stop()
      await waitForCompletion()
    }
    await flushChatWrites()
    await engine.unload().catch(() => undefined)
    for (const record of get().installed) {
      if (record.location === 'native' && record.storagePath) await engine.deleteNativeFile(record.storagePath)
    }
    await engine.clearWebCache().catch(() => undefined)
    await db.delete()
    window.location.reload()
  },

  reloadModel: async () => {
    if (get().generatingChatId) {
      get().toastMessage('Wait for the current reply to finish.', 'info')
      return
    }
    const chat = get().chats.find((entry) => entry.id === get().activeChatId)
    if (!chat) return
    const model = get().resolveModel(chat.modelId)
    const record = get().installed.find((entry) => entry.modelId === chat.modelId)
    if (!model || !record) return
    try {
      await engine.unload()
      set((current) => ({
        engineStatus: { ...current.engineStatus, loadedModelId: null, loadProgress: null, loadingModelId: null },
      }))
      await get().activateModel(model.id, true)
      get().toastMessage('Model reloaded with the new context length.', 'success')
    } catch {
      // activateModel already reports the failure.
    }
  },
}))
