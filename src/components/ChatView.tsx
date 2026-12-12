import { ArrowDown, Copy, Download, RefreshCw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import type { Message } from '../types'
import { Composer } from './Composer'
import { Logo } from './Logo'
import { Markdown } from './Markdown'

const SUGGESTIONS = [
  'Explain zero-knowledge proofs like I am five.',
  'Draft a polite follow-up email after no reply.',
  'Plan a 3-day budget trip to Istanbul.',
  'Why is my Python dictionary raising a KeyError?',
]

export function ChatView() {
  const chat = useApp((state) => state.chats.find((entry) => entry.id === state.activeChatId))
  const installed = useApp((state) => state.installed)
  const generatingChatId = useApp((state) => state.generatingChatId)
  const loadingModelId = useApp((state) => state.engineStatus.loadingModelId)
  const loadProgress = useApp((state) => state.engineStatus.loadProgress)
  const resolveModel = useApp((state) => state.resolveModel)
  const send = useApp((state) => state.send)
  const regenerate = useApp((state) => state.regenerate)
  const setView = useApp((state) => state.setView)
  const toastMessage = useApp((state) => state.toastMessage)

  const scroller = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const [atBottom, setAtBottom] = useState(true)

  const messages = chat?.messages ?? []
  const generating = chat != null && generatingChatId === chat.id
  const model = chat ? resolveModel(chat.modelId) : undefined
  const record = chat ? installed.find((entry) => entry.modelId === chat.modelId) : undefined
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant')

  const streamedLength = lastAssistant?.content.length ?? 0

  useEffect(() => {
    const element = scroller.current
    if (element && stick.current) element.scrollTop = element.scrollHeight
  }, [messages.length, streamedLength, generating])

  const onScroll = () => {
    const element = scroller.current
    if (!element) return
    const bottom = element.scrollHeight - element.scrollTop - element.clientHeight < 96
    stick.current = bottom
    setAtBottom(bottom)
  }

  const jumpToLatest = () => {
    const element = scroller.current
    if (!element) return
    stick.current = true
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' })
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toastMessage('Copied to clipboard.', 'success')
    } catch {
      toastMessage('Clipboard is not available in this browser.', 'error')
    }
  }

  if (!chat) return <div className="chat-view" />

  return (
    <div className="chat-view">
      <div className="messages" ref={scroller} onScroll={onScroll}>
        <div className="messages-inner">
          {messages.length === 0 ? (
            <div className="empty">
              <div className="empty-mark">
                <Logo size={54} />
              </div>
              <h1>
                Ask anything.
                <br />
                <em>Nothing leaves this device.</em>
              </h1>
              <p>
                LocalMind runs {model ? `${model.name} ` : 'a small language model '}
                entirely on your CPU. No account, no cloud, no API key.
              </p>
              {record ? (
                <div className="suggestions">
                  {SUGGESTIONS.map((prompt) => (
                    <button key={prompt} type="button" onClick={() => void send(prompt)}>
                      {prompt}
                    </button>
                  ))}
                </div>
              ) : (
                <button type="button" className="btn primary" onClick={() => setView('models')}>
                  <Download size={16} /> Get your first model
                </button>
              )}
              <div className="empty-foot">
                <span className="dot ok" />
                {model ? `${model.name} · ${model.quant}` : 'CPU only'} ·{' '}
                {record ? 'ready when you are' : 'no model downloaded'}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <MessageItem
                key={message.id}
                message={message}
                modelName={message.modelId ? resolveModel(message.modelId)?.name : undefined}
                streaming={generating && index === messages.length - 1}
                isLast={message.id === lastAssistant?.id}
                onCopy={(text) => void copy(text)}
                onRegenerate={() => void regenerate()}
              />
            ))
          )}
        </div>
      </div>

      {loadingModelId && loadProgress != null ? (
        <div className="load-strip">
          <span>Loading model… {Math.round(loadProgress * 100)}%</span>
          <div className="load-bar">
            <span style={{ width: `${Math.round(loadProgress * 100)}%` }} />
          </div>
        </div>
      ) : null}

      <Composer />

      {!atBottom && messages.length > 0 ? (
        <button type="button" className="jump" onClick={jumpToLatest}>
          <ArrowDown size={15} /> Latest
        </button>
      ) : null}
    </div>
  )
}

interface MessageItemProps {
  message: Message
  modelName?: string
  streaming: boolean
  isLast: boolean
  onCopy: (text: string) => void
  onRegenerate: () => void
}

function MessageItem({ message, modelName, streaming, isLast, onCopy, onRegenerate }: MessageItemProps) {
  if (message.role === 'user') {
    return (
      <div className="msg user">
        <div className="bubble">{message.content}</div>
      </div>
    )
  }
  if (message.role === 'system') return null

  return (
    <div className={`msg assistant${message.error ? ' error' : ''}`}>
      <div className="avatar">
        <Logo size={18} />
      </div>
      <div className="msg-body">
        <div className="msg-head">
          <span>LocalMind</span>
          {modelName ? <span className="dim">· {modelName}</span> : null}
        </div>

        {message.reasoning ? (
          <details className="reasoning" open={streaming && !message.content}>
            <summary>
              <Sparkles size={13} /> {streaming && !message.content ? 'Thinking…' : 'Thinking'}
            </summary>
            <div className="reasoning-body">{message.reasoning}</div>
          </details>
        ) : null}

        {message.content ? (
          message.error ? (
            <div className="error-text">{message.content}</div>
          ) : (
            <Markdown>{message.content}</Markdown>
          )
        ) : streaming ? (
          <div className="typing" aria-label="Generating">
            <span />
            <span />
            <span />
          </div>
        ) : null}

        <div className="msg-foot">
          {message.stats ? (
            <span className="stats">
              {message.stats.estimated ? '≈ ' : ''}
              {message.stats.tokens} tok ·{' '}
              {message.stats.tps > 0 ? `${message.stats.tps.toFixed(1)} tok/s` : '—'} ·{' '}
              {(message.stats.ms / 1000).toFixed(1)}s
            </span>
          ) : null}
          {message.stopped ? <span className="tag">stopped</span> : null}
          {message.content && !streaming ? (
            <div className="msg-actions">
              <button
                type="button"
                className="icon-btn tiny"
                title="Copy reply"
                onClick={() => onCopy(message.content)}
              >
                <Copy size={13} />
              </button>
              {isLast ? (
                <button type="button" className="icon-btn tiny" title="Regenerate" onClick={onRegenerate}>
                  <RefreshCw size={13} />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
