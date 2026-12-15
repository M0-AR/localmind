import type { GenParams, InstalledModel, ModelDef, Settings } from './types'

export const DEFAULT_SYSTEM_PROMPT =
  'You are LocalMind, a helpful, direct assistant running entirely on the user’s device. Answer clearly and use Markdown when it helps. If you are unsure, say so instead of guessing.'

const APACHE = 'Apache-2.0'

export const CATALOG: ModelDef[] = [
  {
    id: 'qwen35-08b-q4',
    name: 'Qwen3.5 0.8B',
    vendor: 'Alibaba',
    description: 'The sweet spot for CPU phones. Small enough to stay snappy, smart enough for everyday questions.',
    license: APACHE,
    licenseUrl: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF',
    url: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf',
    fileName: 'Qwen3.5-0.8B-Q4_K_M.gguf',
    sizeBytes: 532517120,
    quant: 'Q4_K_M',
    contextTrain: 262144,
    layers: 24,
    kvHeads: 2,
    headDim: 256,
    minRamGB: 2,
    speed: 4,
    recommended: false,
    tags: ['Experimental', 'Multilingual'],
    note: 'Experimental: may hallucinate or loop. Prefer LFM2 700M for Arabic and English.',
  },
  {
    id: 'lfm2-700m-q4',
    name: 'LFM2 700M',
    vendor: 'Liquid AI',
    description: 'The best bilingual pick under 1B. Handles Arabic and English well, stays fast and fits almost anywhere.',
    license: 'LFM Open License v1.0',
    licenseUrl: 'https://huggingface.co/LiquidAI/LFM2-700M-GGUF/blob/main/LICENSE',
    url: 'https://huggingface.co/LiquidAI/LFM2-700M-GGUF/resolve/main/LFM2-700M-Q4_K_M.gguf',
    fileName: 'LFM2-700M-Q4_K_M.gguf',
    sizeBytes: 468624320,
    quant: 'Q4_K_M',
    contextTrain: 32768,
    layers: 16,
    kvHeads: 8,
    headDim: 64,
    minRamGB: 2,
    speed: 4,
    recommended: true,
    tags: ['Arabic', 'English', 'Balanced'],
    note: 'Best all-round choice under 1B. LFM Open License v1.0.',
  },
  {
    id: 'lfm25-350m-q4',
    name: 'LFM2.5 350M',
    vendor: 'Liquid AI',
    description: 'The fastest bilingual option. Great for older phones, quick answers and the browser.',
    license: 'LFM Open License v1.0',
    licenseUrl: 'https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/blob/main/LICENSE',
    url: 'https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/main/LFM2.5-350M-QAD-Q4_0.gguf',
    fileName: 'LFM2.5-350M-QAD-Q4_0.gguf',
    sizeBytes: 219312832,
    quant: 'Q4_0 (QAD)',
    contextTrain: 32768,
    layers: 16,
    kvHeads: 8,
    headDim: 64,
    minRamGB: 1,
    speed: 5,
    tags: ['Tiny', 'Arabic', 'English', 'Fast'],
    note: 'Quantization-aware distillation. Very fast, slightly less polished than LFM2 700M.',
  },
  {
    id: 'qwen35-2b-q4',
    name: 'Qwen3.5 2B',
    vendor: 'Alibaba',
    description: 'More reasoning power while still fitting comfortably on a mid-range phone. A good daily driver.',
    license: APACHE,
    licenseUrl: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF',
    url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_0.gguf',
    fileName: 'Qwen3.5-2B-Q4_0.gguf',
    sizeBytes: 1214873856,
    quant: 'Q4_0',
    contextTrain: 262144,
    layers: 24,
    kvHeads: 2,
    headDim: 256,
    minRamGB: 5,
    speed: 3,
    tags: ['Balanced', '8 GB phones'],
    note: 'Best all-round choice when you have 6 GB of RAM or more.',
  },
  {
    id: 'qwen35-08b-q8',
    name: 'Qwen3.5 0.8B',
    vendor: 'Alibaba',
    description: 'The same tiny model at higher precision. Better answers, a little more memory and a little slower.',
    license: APACHE,
    licenseUrl: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF',
    url: 'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q8_0.gguf',
    fileName: 'Qwen3.5-0.8B-Q8_0.gguf',
    sizeBytes: 811843840,
    quant: 'Q8_0',
    contextTrain: 262144,
    layers: 24,
    kvHeads: 2,
    headDim: 256,
    minRamGB: 4,
    speed: 4,
    tags: ['Quality', 'Small'],
  },
  {
    id: 'qwen35-2b-q8',
    name: 'Qwen3.5 2B',
    vendor: 'Alibaba',
    description: 'Near-lossless quality for laptops and high-memory phones. Slower on a CPU, but noticeably sharper.',
    license: APACHE,
    licenseUrl: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF',
    url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q8_0.gguf',
    fileName: 'Qwen3.5-2B-Q8_0.gguf',
    sizeBytes: 2012012800,
    quant: 'Q8_0',
    contextTrain: 262144,
    layers: 24,
    kvHeads: 2,
    headDim: 256,
    minRamGB: 8,
    speed: 2,
    tags: ['Best quality', 'High memory'],
    note: 'Recommended for desktops and phones with 12 GB of RAM.',
  },
  {
    id: 'smollm2-360m-q4',
    name: 'SmolLM2 360M',
    vendor: 'Hugging Face',
    description: 'Tiny and quick. Ideal for the browser, older phones and quick drafts when memory is tight.',
    license: APACHE,
    licenseUrl: 'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct',
    url: 'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_0.gguf',
    fileName: 'SmolLM2-360M-Instruct-Q4_0.gguf',
    sizeBytes: 229733280,
    quant: 'Q4_0',
    contextTrain: 8192,
    layers: 32,
    kvHeads: 5,
    headDim: 64,
    minRamGB: 1,
    speed: 5,
    tags: ['Tiny', 'Web demo'],
    note: 'Very small. Good for testing and low-end devices.',
  },
]

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'amber',
  fontScale: 'm',
  deviceRamGB: 4,
  threads: 4,
  defaultContext: 4096,
  defaultMaxTokens: 512,
  temperature: 0.7,
  topP: 0.95,
  topK: 40,
  repeatPenalty: 1.1,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  onboarded: false,
}

export function defaultParams(settings: Settings): GenParams {
  return {
    temperature: settings.temperature,
    topP: settings.topP,
    topK: settings.topK,
    repeatPenalty: settings.repeatPenalty,
    maxTokens: settings.defaultMaxTokens,
    contextLength: settings.defaultContext,
  }
}

export function findModel(id: string, installed: InstalledModel[]): ModelDef | undefined {
  return CATALOG.find((model) => model.id === id) ?? installed.find((entry) => entry.modelId === id)?.model
}

export function recommendedModel(deviceRamGB: number): ModelDef {
  if (deviceRamGB >= 8) return CATALOG.find((model) => model.id === 'qwen35-2b-q4') ?? CATALOG[0]
  if (deviceRamGB >= 4) return CATALOG.find((model) => model.id === 'lfm2-700m-q4') ?? CATALOG[0]
  if (deviceRamGB >= 2) return CATALOG.find((model) => model.id === 'lfm25-350m-q4') ?? CATALOG[0]
  return CATALOG.find((model) => model.id === 'lfm25-350m-q4') ?? CATALOG[0]
}

export function defaultRamGB(platform: 'ios' | 'android' | 'web'): number {
  return platform === 'web' ? 8 : 4
}
