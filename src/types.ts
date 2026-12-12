export type Role = 'system' | 'user' | 'assistant'
export type View = 'chat' | 'models' | 'settings'
export type ThemeMode = 'system' | 'light' | 'dark'
export type Accent = 'amber' | 'teal' | 'plum' | 'blue'
export type Platform = 'ios' | 'android' | 'web'

export interface GenParams {
  temperature: number
  topP: number
  topK: number
  repeatPenalty: number
  maxTokens: number
  contextLength: number
}

export interface MessageStats {
  tokens: number
  ms: number
  tps: number
  firstTokenMs: number
  estimated?: boolean
}

export interface Message {
  id: string
  role: Role
  content: string
  reasoning?: string
  createdAt: number
  error?: boolean
  stopped?: boolean
  stats?: MessageStats
  modelId?: string
}

export interface Chat {
  id: string
  title: string
  modelId: string
  systemPrompt: string
  params: GenParams
  messages: Message[]
  createdAt: number
  updatedAt: number
}

export interface ModelDef {
  id: string
  name: string
  vendor: string
  description: string
  license: string
  licenseUrl: string
  url: string
  fileName: string
  sizeBytes: number
  quant: string
  contextTrain: number
  layers: number
  kvHeads: number
  headDim: number
  minRamGB: number
  speed: number
  recommended?: boolean
  tags: string[]
  note?: string
}

export interface InstalledModel {
  modelId: string
  model: ModelDef
  url: string
  fileName: string
  sizeBytes: number
  path?: string
  storagePath?: string
  installedAt: number
  location: 'native' | 'web'
}

export interface Settings {
  theme: ThemeMode
  accent: Accent
  fontScale: 's' | 'm' | 'l'
  deviceRamGB: number
  threads: number
  defaultContext: number
  defaultMaxTokens: number
  temperature: number
  topP: number
  topK: number
  repeatPenalty: number
  systemPrompt: string
  onboarded: boolean
}

export interface DeviceState {
  platform: Platform
  model: string
  osVersion: string
  ramGB: number
  ramSource: 'browser' | 'user' | 'default'
}

export interface DownloadState {
  loaded: number
  total: number
  status: 'downloading' | 'done' | 'error'
  error?: string
}

export interface Toast {
  id: number
  message: string
  kind: 'info' | 'error' | 'success'
}

export interface EngineStatus {
  loadedModelId: string | null
  loadingModelId: string | null
  loadProgress: number | null
  lastTps: number | null
  error: string | null
}

export interface ChatMessageParam {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface Delta {
  text?: string
  reasoning?: string
}
