import './style.css'
import { NeuralGame } from './neural-game'

function byId<T extends Element = HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`Missing #${id}`)
  return node as unknown as T
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const DEMO = {
  chat: {
    url: 'localmind.app/demo/chat',
    poster: './demo/chat.png',
    caption: 'A seeded conversation shows the reply, Markdown, token stats and the chat settings panel.',
  },
  models: {
    url: 'localmind.app/demo/models',
    poster: './demo/models.png',
    caption: 'The model catalog shows fit badges, sizes and a custom GGUF entry point. Nothing downloads until you ask.',
  },
  context: {
    url: 'localmind.app/demo/context',
    poster: './demo/context.png',
    caption: 'Chat settings expose context length, temperature and a live memory estimate for the selected model.',
  },
  settings: {
    url: 'localmind.app/demo/settings',
    poster: './demo/settings.png',
    caption: 'Settings covers theme, accent, import/export and a full local reset. No account is involved.',
  },
} as const

type DemoId = keyof typeof DEMO

function isDemoId(value: string | undefined): value is DemoId {
  return value === 'chat' || value === 'models' || value === 'context' || value === 'settings'
}

function initDemo(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.demo-tab'))
  const stage = byId<HTMLElement>('demo-stage')
  const poster = byId<HTMLElement>('demo-poster')
  const posterImage = poster.querySelector<HTMLImageElement>('img')
  const launch = byId<HTMLButtonElement>('launch-demo')
  const frame = byId<HTMLIFrameElement>('demo-frame')
  const loading = byId<HTMLElement>('demo-loading')
  const fallback = byId<HTMLElement>('demo-fallback')
  const urlLabel = byId<HTMLElement>('demo-url')
  const openLink = byId<HTMLAnchorElement>('demo-open')
  const caption = byId<HTMLElement>('demo-caption')
  const browse = byId<HTMLButtonElement>('browse-pages')
  const gallery = byId<HTMLElement>('page-gallery')

  let active: DemoId = 'chat'
  let started = false
  let loaded: DemoId | null = null
  let failed = false
  let loadTimer: number | undefined

  const clearTimer = (): void => {
    if (loadTimer !== undefined) {
      window.clearTimeout(loadTimer)
      loadTimer = undefined
    }
  }

  const paint = (id: DemoId): void => {
    active = id
    const page = DEMO[id]
    if (posterImage) {
      posterImage.src = page.poster
      posterImage.alt = `${id} screen preview`
    }
    poster.dataset.demo = id
    urlLabel.textContent = page.url
    openLink.href = `./?demo=${id}`
    caption.textContent = page.caption
    stage.setAttribute('aria-labelledby', `tab-${id}`)
    for (const tab of tabs) {
      const selected = tab.dataset.demo === id
      tab.classList.toggle('is-active', selected)
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
    }
  }

  const showFallback = (): void => {
    clearTimer()
    loaded = null
    failed = true
    poster.hidden = true
    loading.hidden = true
    frame.hidden = true
    fallback.hidden = false
  }

  const load = (id: DemoId): void => {
    if (loaded === id && !failed) return
    clearTimer()
    failed = false
    loaded = id
    fallback.hidden = true
    poster.hidden = true
    loading.hidden = false
    frame.hidden = true
    frame.src = `./?demo=${id}`
    loadTimer = window.setTimeout(showFallback, 15000)
  }

  const activate = (id: DemoId, launchIt = false): void => {
    paint(id)
    if (launchIt) started = true
    if (started) load(id)
  }

  for (const [index, tab] of tabs.entries()) {
    const id = isDemoId(tab.dataset.demo) ? tab.dataset.demo : 'chat'
    tab.addEventListener('click', () => activate(id))
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return
      event.preventDefault()
      let next = index
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
      if (event.key === 'Home') next = 0
      if (event.key === 'End') next = tabs.length - 1
      const target = tabs[next]
      if (!target) return
      target.focus()
      activate(isDemoId(target.dataset.demo) ? target.dataset.demo : 'chat')
    })
  }

  launch.addEventListener('click', () => {
    started = true
    load(active)
  })

  frame.addEventListener('load', () => {
    if (!started) return
    clearTimer()
    loading.hidden = true
    fallback.hidden = true
    frame.hidden = false
  })

  frame.addEventListener('error', showFallback)

  browse.addEventListener('click', () => {
    const opening = gallery.hidden
    gallery.hidden = !opening
    browse.setAttribute('aria-expanded', String(opening))
    browse.textContent = opening ? 'Hide all pages' : 'Browse all pages'
  })

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !gallery.hidden) {
      gallery.hidden = true
      browse.setAttribute('aria-expanded', 'false')
      browse.textContent = 'Browse all pages'
      browse.focus()
    }
  })

  paint(active)
}

function initReveal(): void {
  const items = Array.from(document.querySelectorAll<HTMLElement>('.reveal'))
  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('in'))
    return
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('in')
        observer.unobserve(entry.target)
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
  )
  items.forEach((item) => observer.observe(item))
}

function initYear(): void {
  byId<HTMLElement>('year').textContent = String(new Date().getFullYear())
}

function initFitCalculator(): void {
  const ram = byId<HTMLInputElement>('fit-ram')
  const size = byId<HTMLInputElement>('fit-size')
  const ctx = byId<HTMLInputElement>('fit-ctx')
  const ramOut = byId<HTMLOutputElement>('fit-ram-out')
  const sizeOut = byId<HTMLOutputElement>('fit-size-out')
  const ctxOut = byId<HTMLOutputElement>('fit-ctx-out')
  const peakOut = byId<HTMLElement>('fit-peak')
  const budgetOut = byId<HTMLElement>('fit-budget')
  const tpsOut = byId<HTMLElement>('fit-tps')
  const verdict = byId<HTMLElement>('fit-verdict')
  const area = byId<SVGPathElement>('fit-area')
  const line = byId<SVGPathElement>('fit-line')
  const budgetLine = byId<SVGLineElement>('fit-budget-line')
  const budgetLabel = byId<SVGTextElement>('fit-budget-label')
  const chart = byId<SVGSVGElement>('fit-chart')

  let dot = document.getElementById('fit-dot') as SVGCircleElement | null
  if (!dot) {
    dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    dot.setAttribute('id', 'fit-dot')
    dot.setAttribute('r', '4')
    dot.setAttribute('class', 'chart-dot')
    chart.append(dot)
  }

  const peakAt = (fileSize: number, context: number): number => fileSize * 1.08 + context * 0.000075 + 0.25
  const yFor = (value: number, max: number): number => 142 - Math.min(value / max, 1) * 124

  const update = (): void => {
    const ramGb = Number(ram.value)
    const fileGb = Number(size.value)
    const context = Number(ctx.value)
    const peak = peakAt(fileGb, context)
    const budget = ramGb * 0.75
    const fits = peak <= budget
    const tight = fits && peak > budget * 0.82
    const speed = fits ? Math.max(6, Math.round(50 - fileGb * 6 - (context / 1024) * 0.8 + Math.min(ramGb, 16) * 0.55)) : 0

    ramOut.textContent = `${ramGb} GB`
    sizeOut.textContent = `${fileGb.toFixed(1)} GB`
    ctxOut.textContent = `${Math.round(context / 1024)}k`
    peakOut.textContent = `${peak.toFixed(1)} GB`
    budgetOut.textContent = `${budget.toFixed(1)} GB`
    tpsOut.textContent = speed ? String(speed) : '—'
    verdict.textContent = !fits ? "Doesn't fit" : tight ? 'Tight fit' : 'Fits'
    verdict.className = fits && !tight ? 'pill teal' : 'pill'
    verdict.dataset.bad = String(!fits)

    const maxContext = Number(ctx.max)
    const minContext = Number(ctx.min)
    const maxPeak = peakAt(fileGb, maxContext)
    const scale = Math.max(budget, maxPeak, 0.5) * 1.08
    const points: Array<[number, number]> = []
    for (let index = 0; index <= 32; index += 1) {
      const value = minContext + ((maxContext - minContext) * index) / 32
      const x = ((value - minContext) / (maxContext - minContext)) * 560
      points.push([x, yFor(peakAt(fileGb, value), scale)])
    }
    const first = points[0]
    const last = points[points.length - 1]
    if (!first || !last) return
    line.setAttribute('d', points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
    area.setAttribute('d', `M ${first[0].toFixed(1)} 146 L ${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')} L ${last[0].toFixed(1)} 146 Z`)

    const budgetY = yFor(budget, scale)
    budgetLine.setAttribute('y1', budgetY.toFixed(1))
    budgetLine.setAttribute('y2', budgetY.toFixed(1))
    budgetLabel.setAttribute('y', Math.max(12, budgetY - 7).toFixed(1))
    budgetLabel.textContent = `safe budget · ${budget.toFixed(1)} GB`

    const dotX = ((context - minContext) / (maxContext - minContext)) * 560
    dot.setAttribute('cx', dotX.toFixed(1))
    dot.setAttribute('cy', yFor(peak, scale).toFixed(1))
    chart.setAttribute('aria-label', `Estimated peak ${peak.toFixed(1)} gigabytes against a ${budget.toFixed(1)} gigabyte safe budget. ${fits ? 'The model fits.' : 'The model does not fit.'}`)
  }

  ram.addEventListener('input', update)
  size.addEventListener('input', update)
  ctx.addEventListener('input', update)
  update()
}

function initEconomicsCalculator(): void {
  const seats = byId<HTMLInputElement>('eco-seats')
  const queries = byId<HTMLInputElement>('eco-q')
  const price = byId<HTMLInputElement>('eco-price')
  const tokens = byId<HTMLInputElement>('eco-tokens')
  const seatsOut = byId<HTMLOutputElement>('eco-seats-out')
  const queriesOut = byId<HTMLOutputElement>('eco-q-out')
  const priceOut = byId<HTMLOutputElement>('eco-price-out')
  const tokensOut = byId<HTMLOutputElement>('eco-tokens-out')
  const cloudOut = byId<HTMLElement>('eco-cloud')
  const localOut = byId<HTMLElement>('eco-local')
  const saveOut = byId<HTMLElement>('eco-save')
  const payback = byId<HTMLElement>('payback')
  const cloudLine = byId<SVGPathElement>('eco-cloud-line')
  const localLine = byId<SVGPathElement>('eco-local-line')
  const dot = byId<SVGCircleElement>('eco-dot')

  const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
  const formatMoney = (value: number): string => `$${money.format(Math.abs(Math.round(value)))}`
  const signedMoney = (value: number): string => `${value < 0 ? '−' : ''}${formatMoney(value)}`
  const yFor = (value: number, max: number): number => 142 - Math.min(value / max, 1) * 124

  const update = (): void => {
    const seatCount = Number(seats.value)
    const dailyQueries = Number(queries.value)
    const pricePerMillion = Number(price.value)
    const answerTokens = Number(tokens.value)
    const monthlyCloud = seatCount * dailyQueries * 30 * (answerTokens / 1_000_000) * pricePerMillion
    const cloud24 = monthlyCloud * 24
    const local24 = seatCount * 40 + 0.5 * 24
    const saving = cloud24 - local24
    const breakEven = monthlyCloud > 0 ? Math.ceil(local24 / monthlyCloud) : 0

    seatsOut.textContent = String(seatCount)
    queriesOut.textContent = String(dailyQueries)
    priceOut.textContent = `$${pricePerMillion.toFixed(2)}`
    tokensOut.textContent = String(answerTokens)
    cloudOut.textContent = formatMoney(cloud24)
    localOut.textContent = formatMoney(local24)
    saveOut.textContent = signedMoney(saving)

    if (cloud24 <= local24) {
      payback.textContent = 'Cloud is cheaper at this usage'
      payback.dataset.bad = 'true'
    } else if (breakEven <= 24) {
      payback.textContent = `Break-even: month ${breakEven}`
      payback.dataset.bad = 'false'
    } else {
      payback.textContent = 'No break-even in 24 months'
      payback.dataset.bad = 'true'
    }

    const maxCost = Math.max(cloud24, local24, 1) * 1.08
    const cloudPath: string[] = []
    const localPath: string[] = []
    for (let month = 0; month <= 24; month += 1) {
      const x = (month / 24) * 560
      cloudPath.push(`${month === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yFor(monthlyCloud * month, maxCost).toFixed(1)}`)
      localPath.push(`${month === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yFor((local24 / 24) * month, maxCost).toFixed(1)}`)
    }
    cloudLine.setAttribute('d', cloudPath.join(' '))
    localLine.setAttribute('d', localPath.join(' '))
    dot.setAttribute('cx', '560')
    dot.setAttribute('cy', yFor(local24, maxCost).toFixed(1))
  }

  seats.addEventListener('input', update)
  queries.addEventListener('input', update)
  price.addEventListener('input', update)
  tokens.addEventListener('input', update)
  update()
}

interface Chapter {
  kicker: string
  title: string
  narration: string
  question: string
  options: readonly string[]
  correct: number
  explanation: string
}

const CHAPTERS: readonly Chapter[] = [
  {
    kicker: 'Chapter 01 · Tokens',
    title: 'A prompt becomes pieces.',
    narration:
      'Language models do not read words. They read tokens: small chunks of text. The tokenizer turns your sentence into a sequence of numbered pieces before anything else happens.',
    question: 'What does a tokenizer produce?',
    options: [
      'Small numeric pieces the model can process',
      'A compressed screenshot of your prompt',
      'A cloud account for the model',
      'A permanent copy of the prompt on a server',
    ],
    correct: 0,
    explanation: 'Exactly. Text becomes token IDs. Those IDs are what the network actually consumes.',
  },
  {
    kicker: 'Chapter 02 · Embeddings',
    title: 'Numbers gain meaning.',
    narration:
      'Each token ID becomes a vector: a list of numbers that places the token in a learned space. Similar meanings end up near each other, so the model can reason about relationships instead of exact spellings.',
    question: 'What is a token embedding?',
    options: [
      'A vector that places a token in a learned space',
      'A password that unlocks the model',
      'A compressed copy of the whole prompt',
      'A list of the user’s contacts',
    ],
    correct: 0,
    explanation: 'Right. Embeddings turn discrete token IDs into continuous vectors the network can combine.',
  },
  {
    kicker: 'Chapter 03 · Attention',
    title: 'Every word looks at the others.',
    narration:
      'Attention lets a token weigh other tokens and pull in the context it needs. In “the lantern was bright because it was lit”, attention connects “it” to “lantern”.',
    question: 'What does attention let a token do?',
    options: [
      'Weigh other tokens and pull in relevant context',
      'Forget every previous token',
      'Send the prompt to a server',
      'Change the user’s operating system',
    ],
    correct: 0,
    explanation: 'Yes. Attention is a context-routing mechanism, not a memory of the whole internet.',
  },
  {
    kicker: 'Chapter 04 · Transformer layers',
    title: 'Layers refine the guess.',
    narration:
      'A transformer stacks attention and small feed-forward networks. Each layer updates the representation, and the final layer turns it into a probability for the next token.',
    question: 'Why do transformers stack layers?',
    options: [
      'Each layer refines the representation and prediction',
      'Each layer stores a different user’s data',
      'Stacking removes the need for training',
      'Only the last layer sees the prompt',
    ],
    correct: 0,
    explanation: 'Correct. Depth lets the model build increasingly abstract features before predicting.',
  },
  {
    kicker: 'Chapter 05 · Quantization',
    title: 'Smaller weights, same shape.',
    narration:
      'Quantization stores weights with fewer bits. A 4-bit model can use roughly a quarter of the memory of a 16-bit model, while keeping the same architecture. The trade is a small quality loss.',
    question: 'What does 4-bit quantization change?',
    options: [
      'It stores weights with fewer bits, trading a little accuracy for less memory',
      'It deletes three quarters of the layers',
      'It turns the model into a website',
      'It makes inference use the GPU only',
    ],
    correct: 0,
    explanation: 'Correct. Quantization is a memory and speed trade-off, not a different architecture.',
  },
  {
    kicker: 'Chapter 06 · Local inference',
    title: 'The answer is computed on your device.',
    narration:
      'Inference is the forward pass that produces the next token. LocalMind runs that loop on your CPU. The model file is downloaded once; prompts and replies stay in local storage.',
    question: 'Where does your prompt go in LocalMind?',
    options: [
      'It stays on the device; only an optional model download uses the network',
      'To a company inference API on every message',
      'To an advertising server for profiling',
      'To the model author’s email inbox',
    ],
    correct: 0,
    explanation: 'Right. The privacy claim is architectural: there is no inference server in the loop.',
  },
  {
    kicker: 'Chapter 07 · Keep the loop closed',
    title: 'Privacy is a property, not a promise.',
    narration:
      'No account, no telemetry, no inference API. LocalMind keeps chats in the browser or app sandbox. The strongest guarantee is that the prompt never needs to leave the device in the first place.',
    question: 'What is the strongest privacy property here?',
    options: [
      'Prompts and chats are not sent to a company server by default',
      'The app promises not to look at your data',
      'The model weights are secretly encrypted',
      'Ads are shown only after midnight',
    ],
    correct: 0,
    explanation: 'Correct. Architecture beats policy: there is no remote inference endpoint to trust.',
  },
]

const SHELL_LABELS = ['Tokens', 'Embeddings', 'Attention', 'Transformer layers', 'Quantized weights', 'Local inference'] as const

function initNeuralLab(): void {
  const canvas = byId<HTMLCanvasElement>('neural-canvas')
  const fallback = byId<HTMLElement>('neuro-fallback')
  const kicker = byId<HTMLElement>('neuro-kicker')
  const title = byId<HTMLElement>('neuro-title')
  const narration = byId<HTMLElement>('neuro-narration')
  const quizQuestion = byId<HTMLElement>('quiz-q')
  const quizOptions = byId<HTMLElement>('quiz-options')
  const quizNote = byId<HTMLElement>('quiz-note')
  const next = byId<HTMLButtonElement>('neuro-next')
  const send = byId<HTMLButtonElement>('neuro-send')
  const voice = byId<HTMLButtonElement>('neuro-voice')
  const reset = byId<HTMLButtonElement>('neuro-reset')
  const progress = byId<HTMLElement>('neuro-progress-bar')
  const layer = byId<HTMLElement>('layer-pill')
  const score = byId<HTMLElement>('score-pill')
  const conceptSpans = Array.from(document.querySelectorAll<HTMLSpanElement>('#concept-map span'))
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null

  let game: NeuralGame | null = null
  let chapter = 0
  let voiceOn = false
  const correct = CHAPTERS.map(() => false)
  const missed = CHAPTERS.map(() => false)
  const wrongPicks = CHAPTERS.map(() => new Set<number>())

  const tip = document.createElement('div')
  tip.className = 'neuro-tip'
  tip.hidden = true
  document.body.append(tip)

  const totalScore = (): number =>
    correct.reduce((sum, solved, index) => sum + (solved ? (missed[index] ? 4 : 10) : 0), 0)

  const speak = (text: string): void => {
    if (!voiceOn || !synth) return
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.96
    utterance.pitch = 0.95
    utterance.volume = 0.95
    synth.speak(utterance)
  }

  const updateHud = (): void => {
    layer.textContent = `Layer ${chapter + 1} / ${CHAPTERS.length}`
    score.textContent = `${totalScore()} pts`
    progress.style.width = `${((chapter + 1) / CHAPTERS.length) * 100}%`
    conceptSpans.forEach((span, index) => {
      span.classList.toggle('is-on', index === chapter)
      span.classList.toggle('is-done', index < chapter)
    })
  }

  const renderQuiz = (): void => {
    const current = CHAPTERS[chapter]
    if (!current) return
    quizQuestion.textContent = current.question
    quizOptions.replaceChildren()
    for (const [index, option] of current.options.entries()) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = option
      if (correct[chapter]) {
        button.disabled = true
        if (index === current.correct) button.classList.add('correct')
      } else if (wrongPicks[chapter]?.has(index)) {
        button.disabled = true
        button.classList.add('wrong')
      }
      button.addEventListener('click', () => answer(index))
      quizOptions.append(button)
    }
    quizNote.textContent = correct[chapter]
      ? current.explanation
      : wrongPicks[chapter]?.size
        ? 'Not quite. Try another answer.'
        : ''
    next.disabled = !correct[chapter]
    next.textContent = chapter === CHAPTERS.length - 1 ? 'Restart the lab' : 'Next concept'
    updateHud()
  }

  const answer = (index: number): void => {
    const current = CHAPTERS[chapter]
    if (!current || correct[chapter]) return
    if (index === current.correct) {
      correct[chapter] = true
      game?.emitToken()
      if (chapter === CHAPTERS.length - 1 && correct.every(Boolean)) game?.celebrate()
      speak(`Correct. ${current.explanation}`)
    } else {
      wrongPicks[chapter]?.add(index)
      missed[chapter] = true
      speak('Not quite. Try another answer.')
    }
    renderQuiz()
  }

  const showChapter = (index: number, animate = true): void => {
    chapter = Math.max(0, Math.min(CHAPTERS.length - 1, index))
    const current = CHAPTERS[chapter]
    if (!current) return
    kicker.textContent = current.kicker
    title.textContent = current.title
    narration.textContent = current.narration
    tip.hidden = true
    game?.setChapter(chapter, animate)
    renderQuiz()
    speak(`${current.title} ${current.narration}`)
  }

  const resetLab = (): void => {
    correct.fill(false)
    missed.fill(false)
    for (const picks of wrongPicks) picks.clear()
    synth?.cancel()
    game?.setChapter(0, true)
    showChapter(0, false)
  }

  const onHover = (shell: number | null, x: number, y: number): void => {
    if (shell === null) {
      tip.hidden = true
      return
    }
    tip.textContent = `${SHELL_LABELS[shell] ?? 'Neural layer'} · click for chapter ${shell + 1}`
    tip.style.left = `${Math.min(window.innerWidth - 220, x + 16)}px`
    tip.style.top = `${Math.min(window.innerHeight - 44, y + 16)}px`
    tip.hidden = false
  }

  next.addEventListener('click', () => {
    if (chapter === CHAPTERS.length - 1) resetLab()
    else showChapter(chapter + 1)
  })
  reset.addEventListener('click', resetLab)
  send.addEventListener('click', () => game?.emitToken())

  if (synth) {
    voice.addEventListener('click', () => {
      voiceOn = !voiceOn
      voice.setAttribute('aria-pressed', String(voiceOn))
      voice.textContent = voiceOn ? 'Voice: on' : 'Voice: off'
      if (voiceOn) {
        const current = CHAPTERS[chapter]
        if (current) speak(`${current.title} ${current.narration}`)
      } else {
        synth.cancel()
      }
    })
  } else {
    voice.disabled = true
    voice.textContent = 'Voice: unavailable'
  }

  let webgl = false
  try {
    const probe = document.createElement('canvas')
    webgl = Boolean(probe.getContext('webgl2'))
  } catch {
    webgl = false
  }

  if (webgl) {
    try {
      game = new NeuralGame({
        canvas,
        reducedMotion: reducedMotion.matches,
        onNodeHover: onHover,
        onNodeClick: (shell) => showChapter(Math.min(shell, CHAPTERS.length - 1)),
      })
    } catch {
      webgl = false
    }
  }

  if (!webgl) {
    canvas.style.visibility = 'hidden'
    fallback.hidden = false
    send.disabled = true
  }

  reducedMotion.addEventListener('change', (event) => game?.setReducedMotion(event.matches))
  window.addEventListener('pagehide', () => game?.dispose(), { once: true })
  showChapter(0, false)
}

function boot(): void {
  initYear()
  initReveal()
  initDemo()
  initFitCalculator()
  initEconomicsCalculator()
  initNeuralLab()
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true })
else boot()
