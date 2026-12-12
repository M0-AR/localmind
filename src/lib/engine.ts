import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { FileTransfer } from '@capacitor/file-transfer'
import { Wllama } from '@wllama/wllama'
import type { ChatMessageParam, Delta, InstalledModel, MessageStats, ModelDef } from '../types'
import { estimateTokens, safeFileName } from './text'

const BASE = import.meta.env.BASE_URL
const native = Capacitor.isNativePlatform()

export interface ChatOptions {
  messages: ChatMessageParam[]
  temperature: number
  topP: number
  topK: number
  repeatPenalty: number
  maxTokens: number
  contextLength: number
}

export interface ChatResult {
  content: string
  reasoning: string
  stats: MessageStats
  stopped: boolean
}

export interface LoadOptions {
  threads: number
  contextLength: number
  onProgress: (loaded: number, total: number) => void
}

export interface NativeDownload {
  path: string
  storagePath: string
  sizeBytes: number
}

function assetUrl(file: string): string {
  return new URL(`${BASE}wllama/${file}`, window.location.href).href
}

function createWllama(): Wllama {
  const wllama = new Wllama(
    { default: assetUrl('wllama.wasm') },
    { allowOffline: true, suppressNativeLog: true },
  )
  wllama.setCompat({ wasm: assetUrl('wllama-compat.wasm') })
  return wllama
}

class Engine {
  readonly kind: 'web' | 'native' = native ? 'native' : 'web'
  loadedModelId: string | null = null
  loadedContext: number | null = null

  private wllama: Wllama | null = null
  private nativeId: number | null = null
  private nativeSeq = 100
  private module: typeof import('@cantoo/capacitor-llama') | null = null
  private abortController: AbortController | null = null
  private stopRequested = false

  async load(model: ModelDef, installed: InstalledModel, options: LoadOptions): Promise<void> {
    if (this.loadedModelId === model.id && (this.loadedContext ?? 0) >= options.contextLength) return
    await this.unload()

    if (this.kind === 'native') {
      const size = installed.storagePath ? await this.nativeFileSize(installed.storagePath) : null
      if (!installed.path || size == null || size <= 0 || (installed.sizeBytes > 0 && size !== installed.sizeBytes)) {
        throw new Error('The model file is missing or incomplete. Please download it again.')
      }
      const mod = (this.module ??= await import('@cantoo/capacitor-llama'))
      const id = ++this.nativeSeq
      await mod.Llama.initContext({
        id,
        model: installed.path,
        n_ctx: options.contextLength,
        n_threads: options.threads,
        n_gpu_layers: 0,
        no_gpu_devices: true,
        use_mlock: false,
        use_mmap: true,
        cache_type_k: 'f16',
        cache_type_v: 'f16',
        reasoning_format: 'auto',
      })
      this.nativeId = id
      this.loadedModelId = model.id
      this.loadedContext = options.contextLength
      return
    }

    const wllama = createWllama()
    try {
      await wllama.loadModelFromUrl(model.url, {
        n_ctx: options.contextLength,
        n_threads: options.threads,
        n_gpu_layers: 0,
        cache_type_k: 'f16',
        cache_type_v: 'f16',
        useCache: true,
        progressCallback: ({ loaded, total }) => options.onProgress(loaded, total || model.sizeBytes),
      })
      this.wllama = wllama
      this.loadedModelId = model.id
      this.loadedContext = options.contextLength
    } catch (error) {
      await wllama.exit().catch(() => undefined)
      throw error
    }
  }

  async chat(options: ChatOptions, onDelta: (delta: Delta) => void): Promise<ChatResult> {
    this.stopRequested = false
    return this.kind === 'native' ? this.chatNative(options, onDelta) : this.chatWeb(options, onDelta)
  }

  async stop(): Promise<void> {
    this.stopRequested = true
    if (this.kind === 'web') {
      this.abortController?.abort()
      return
    }
    if (this.nativeId != null && this.module) {
      await this.module.Llama.stopCompletion({ id: this.nativeId }).catch(() => undefined)
    }
  }

  async unload(): Promise<void> {
    if (this.kind === 'web') {
      const wllama = this.wllama
      this.wllama = null
      if (wllama) await wllama.exit().catch(() => undefined)
    } else if (this.nativeId != null) {
      const id = this.nativeId
      const mod = this.module
      this.nativeId = null
      if (mod) await mod.Llama.releaseContext({ id }).catch(() => undefined)
    }
    this.loadedModelId = null
    this.loadedContext = null
  }

  async downloadNative(model: ModelDef, onProgress: (loaded: number, total: number) => void): Promise<NativeDownload> {
    const directory = this.nativeDirectory()
    const storagePath = `models/${safeFileName(model.id)}.gguf`
    await Filesystem.mkdir({ path: 'models', directory, recursive: true }).catch(() => undefined)
    const { uri } = await Filesystem.getUri({ path: storagePath, directory })
    const listener = await FileTransfer.addListener('progress', (progress) => {
      if (progress.type !== 'download') return
      onProgress(
        progress.bytes ?? 0,
        progress.lengthComputable && progress.contentLength > 0 ? progress.contentLength : model.sizeBytes,
      )
    })
    try {
      await FileTransfer.downloadFile({ url: model.url, path: uri, progress: true })
    } catch (error) {
      await Filesystem.deleteFile({ path: storagePath, directory }).catch(() => undefined)
      throw error
    } finally {
      await listener.remove().catch(() => undefined)
    }
    const stat = await Filesystem.stat({ path: storagePath, directory })
    const sizeBytes = stat.size ?? 0
    if (model.sizeBytes > 0 && sizeBytes !== model.sizeBytes) {
      await Filesystem.deleteFile({ path: storagePath, directory }).catch(() => undefined)
      throw new Error(`The download was incomplete (${sizeBytes} of ${model.sizeBytes} bytes). Please try again.`)
    }
    const path = decodeURIComponent(uri.replace(/^file:\/\//, ''))
    return { path, storagePath, sizeBytes }
  }

  async nativeFileSize(storagePath: string): Promise<number | null> {
    try {
      const stat = await Filesystem.stat({ path: storagePath, directory: this.nativeDirectory() })
      return stat.size ?? 0
    } catch {
      return null
    }
  }

  async deleteNativeFile(storagePath: string): Promise<void> {
    await Filesystem.deleteFile({ path: storagePath, directory: this.nativeDirectory() }).catch(() => undefined)
  }

  async cleanupModelFiles(storagePaths: string[]): Promise<void> {
    if (!native) return
    const directory = this.nativeDirectory()
    const keep = new Set(storagePaths.map((path) => path.split('/').pop()).filter(Boolean))
    try {
      const { files } = await Filesystem.readdir({ path: 'models', directory })
      for (const entry of files) {
        const name = typeof entry === 'string' ? entry : entry.name
        if (!name.endsWith('.gguf') || keep.has(name)) continue
        await Filesystem.deleteFile({ path: `models/${name}`, directory }).catch(() => undefined)
      }
    } catch {
      // The models directory may not exist yet.
    }
  }

  private nativeDirectory(): Directory {
    return Capacitor.getPlatform() === 'ios' ? Directory.Cache : Directory.Data
  }

  async deleteWebModel(url: string): Promise<void> {
    const wllama = this.wllama ?? createWllama()
    try {
      await wllama.cacheManager.delete(url)
    } finally {
      if (wllama !== this.wllama) await wllama.exit().catch(() => undefined)
    }
  }

  async clearWebCache(): Promise<void> {
    const wllama = this.wllama ?? createWllama()
    try {
      await wllama.cacheManager.clear()
    } finally {
      if (wllama !== this.wllama) await wllama.exit().catch(() => undefined)
    }
  }

  private async chatWeb(options: ChatOptions, onDelta: (delta: Delta) => void): Promise<ChatResult> {
    const wllama = this.wllama
    if (!wllama) throw new Error('No model is loaded.')
    const controller = new AbortController()
    this.abortController = controller
    let content = ''
    let reasoning = ''
    let firstTokenAt = 0
    const startedAt = performance.now()

    try {
      await wllama.createChatCompletion({
        messages: options.messages,
        stream: true,
        temperature: options.temperature,
        top_p: options.topP,
        top_k: options.topK,
        penalty_repeat: options.repeatPenalty,
        penalty_last_n: 64,
        max_tokens: options.maxTokens,
        seed: -1,
        abortSignal: controller.signal,
        onData: (chunk) => {
          const delta = chunk.choices?.[0]?.delta as
            | { content?: string; reasoning_content?: string }
            | undefined
          if (!delta) return
          const text = delta.content ?? ''
          const thinking = delta.reasoning_content ?? ''
          if ((text || thinking) && firstTokenAt === 0) firstTokenAt = performance.now()
          if (text) {
            content += text
            onDelta({ text })
          }
          if (thinking) {
            reasoning += thinking
            onDelta({ reasoning: thinking })
          }
        },
      })
    } catch (error) {
      if (!controller.signal.aborted && !this.stopRequested) throw error
    } finally {
      this.abortController = null
    }

    const stopped = this.stopRequested || controller.signal.aborted
    this.stopRequested = false
    const endedAt = performance.now()

    let tokens = 0
    let estimated = false
    try {
      tokens = (await wllama.tokenize(`${content}${reasoning}`)).length
    } catch {
      estimated = true
    }
    if (tokens === 0) {
      tokens = estimateTokens(`${content}${reasoning}`)
      estimated = true
    }

    const generationMs = firstTokenAt > 0 ? endedAt - firstTokenAt : endedAt - startedAt
    const tps = tokens > 0 && generationMs > 0 ? tokens / (generationMs / 1000) : 0
    return {
      content,
      reasoning,
      stats: {
        tokens,
        ms: Math.round(endedAt - startedAt),
        tps,
        firstTokenMs: firstTokenAt > 0 ? Math.round(firstTokenAt - startedAt) : 0,
        estimated,
      },
      stopped,
    }
  }

  private async chatNative(options: ChatOptions, onDelta: (delta: Delta) => void): Promise<ChatResult> {
    const mod = (this.module ??= await import('@cantoo/capacitor-llama'))
    if (this.nativeId == null) throw new Error('No model is loaded.')
    const id = this.nativeId
    let content = ''
    let reasoning = ''
    let firstTokenAt = 0
    let tokens = 0
    const startedAt = performance.now()

    const listener = await mod.Llama.addListener('onToken', (event) => {
      if (event.contextId !== id) return
      const piece = event.tokenResult.token
      if (!piece) return
      if (firstTokenAt === 0) firstTokenAt = performance.now()
      tokens += 1
      content += piece
      onDelta({ text: piece })
    })

    try {
      const result = await mod.Llama.completion({
        id,
        params: {
          messages: options.messages,
          n_predict: options.maxTokens,
          temperature: options.temperature,
          top_p: options.topP,
          top_k: options.topK,
          penalty_repeat: options.repeatPenalty,
          penalty_last_n: 64,
          seed: -1,
          emit_partial_completion: true,
        },
      })
      if (result.content) content = result.content
      if (result.reasoning_content) reasoning = result.reasoning_content
    } finally {
      await listener.remove().catch(() => undefined)
    }

    const stopped = this.stopRequested
    this.stopRequested = false
    const endedAt = performance.now()
    const generationMs = firstTokenAt > 0 ? endedAt - firstTokenAt : endedAt - startedAt
    const finalTokens = tokens || estimateTokens(`${content}${reasoning}`)
    const tps = finalTokens > 0 && generationMs > 0 ? finalTokens / (generationMs / 1000) : 0
    return {
      content,
      reasoning,
      stats: {
        tokens: finalTokens,
        ms: Math.round(endedAt - startedAt),
        tps,
        firstTokenMs: firstTokenAt > 0 ? Math.round(firstTokenAt - startedAt) : 0,
        estimated: tokens === 0,
      },
      stopped,
    }
  }
}

export const engine = new Engine()
