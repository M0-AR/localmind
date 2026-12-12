import type { ModelDef } from '../types'

const MIB = 1024 * 1024
const GIB = 1024 * 1024 * 1024

export type FitVerdict = 'fits' | 'tight' | 'wont'

export interface FitEstimate {
  weights: number
  kv: number
  overhead: number
  peak: number
  budget: number
  ratio: number
  verdict: FitVerdict
  contextLength: number
}

export function estimateFit(
  model: ModelDef,
  contextLength: number,
  deviceRamGB: number,
  native: boolean,
): FitEstimate {
  const weights = model.sizeBytes
  const kv = 2 * model.layers * model.kvHeads * model.headDim * contextLength * 2
  const overhead = (native ? 300 : 360) * MIB
  const peak = weights + kv + overhead
  const budget = deviceRamGB * GIB * (native ? 0.55 : 0.6)
  const ratio = peak / budget
  const verdict: FitVerdict = ratio <= 0.8 ? 'fits' : ratio <= 1 ? 'tight' : 'wont'
  return { weights, kv, overhead, peak, budget, ratio, verdict, contextLength }
}

export function fitLabel(verdict: FitVerdict): string {
  if (verdict === 'fits') return 'Fits'
  if (verdict === 'tight') return 'Tight'
  return 'Too big'
}

export function speedLabel(speed: number): string {
  if (speed >= 5) return 'Very fast'
  if (speed >= 4) return 'Fast'
  if (speed >= 3) return 'Moderate'
  if (speed >= 2) return 'Slow'
  return 'Very slow'
}
