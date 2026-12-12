import type { ChatMessageParam, Message } from '../types'

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB'
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(Math.round(value))
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString()
}

export function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return 'New chat'
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean
}

export function estimateTokens(text: string): number {
  let ascii = 0
  let wide = 0
  for (const char of text) {
    if (char.codePointAt(0)! > 127) wide += 1
    else ascii += 1
  }
  return Math.ceil(ascii / 3.6 + wide) + 6
}

export function sumTokens(messages: ChatMessageParam[]): number {
  return messages.reduce((total, message) => total + estimateTokens(message.content) + 4, 0)
}

export interface BuiltPrompt {
  messages: ChatMessageParam[]
  trimmed: boolean
  estimatedTokens: number
}

export function buildPrompt(
  history: Message[],
  systemPrompt: string,
  contextLength: number,
  maxTokens: number,
): BuiltPrompt {
  const budget = Math.max(512, contextLength - maxTokens - 128)
  const system = systemPrompt.trim()
  const usable = history
    .filter((message) => !message.error && message.content.trim().length > 0)
    .map<ChatMessageParam>((message) => ({ role: message.role, content: message.content }))

  let used = system ? estimateTokens(system) + 4 : 0
  const selected: ChatMessageParam[] = []
  let trimmed = false

  for (let index = usable.length - 1; index >= 0; index -= 1) {
    const message = usable[index]
    if (!message) continue
    const cost = estimateTokens(message.content) + 4
    if (used + cost > budget) {
      trimmed = true
      if (selected.length === 0) {
        const room = Math.max(256, Math.floor((budget - used) * 3.4))
        selected.unshift({ role: message.role, content: message.content.slice(0, room) })
        used += estimateTokens(selected[0]?.content ?? '')
      }
      break
    }
    selected.unshift(message)
    used += cost
  }

  const messages: ChatMessageParam[] = []
  if (system) messages.push({ role: 'system', content: system })
  messages.push(...selected)
  return { messages, trimmed, estimatedTokens: used }
}

export interface ThinkSplit {
  content: string
  reasoning: string
  open: boolean
}

export function splitThink(raw: string): ThinkSplit {
  const openTag = ' thinking'
  const closeTag = '</think>'
  const openIndex = raw.indexOf(openTag)
  if (openIndex === -1) {
    return { content: raw.trimStart(), reasoning: '', open: false }
  }
  const before = raw.slice(0, openIndex)
  const rest = raw.slice(openIndex + openTag.length)
  const closeIndex = rest.indexOf(closeTag)
  if (closeIndex === -1) {
    return { content: before.trimStart(), reasoning: rest, open: true }
  }
  const reasoning = rest.slice(0, closeIndex)
  const after = rest.slice(closeIndex + closeTag.length)
  return { content: `${before}${after}`.trimStart(), reasoning, open: false }
}

export function stripThink(raw: string): string {
  return splitThink(raw).content
}

export function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'model.gguf'
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function guessNameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname
    const file = path.split('/').pop() ?? 'Custom model'
    return file.replace(/\.gguf$/i, '').replace(/[-_]+/g, ' ')
  } catch {
    return 'Custom model'
  }
}
