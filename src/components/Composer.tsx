import { SendHorizontal, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'

export function Composer() {
  const chat = useApp((state) => state.chats.find((entry) => entry.id === state.activeChatId))
  const installed = useApp((state) => state.installed)
  const generating = useApp((state) => state.generatingChatId !== null)
  const resolveModel = useApp((state) => state.resolveModel)
  const send = useApp((state) => state.send)
  const stop = useApp((state) => state.stop)
  const setView = useApp((state) => state.setView)
  const [text, setText] = useState('')
  const textarea = useRef<HTMLTextAreaElement>(null)

  const record = chat ? installed.find((entry) => entry.modelId === chat.modelId) : undefined
  const model = chat ? resolveModel(chat.modelId) : undefined

  useEffect(() => {
    const element = textarea.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 176)}px`
  }, [text])

  const submit = () => {
    const clean = text.trim()
    if (!clean || generating) return
    setText('')
    void send(clean)
  }

  return (
    <div className="composer-wrap">
      {!record && chat ? (
        <div className="composer-hint">
          <span>This chat has no downloaded model yet.</span>
          <button type="button" className="btn small" onClick={() => setView('models')}>
            Browse models
          </button>
        </div>
      ) : null}
      <div className="composer">
        <textarea
          ref={textarea}
          value={text}
          rows={1}
          placeholder={record ? `Message ${model?.name ?? 'LocalMind'}…` : 'Download a model to start chatting…'}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              submit()
            }
          }}
        />
        {generating ? (
          <button type="button" className="send stop" onClick={() => void stop()} title="Stop generating">
            <Square size={15} fill="currentColor" />
          </button>
        ) : (
          <button type="button" className="send" onClick={submit} disabled={!text.trim()} title="Send">
            <SendHorizontal size={17} />
          </button>
        )}
      </div>
      <div className="composer-meta">
        <span>Enter to send · Shift+Enter for a new line</span>
        <span>{record ? `${model?.quant ?? 'GGUF'} · on this device` : 'Nothing is uploaded'}</span>
      </div>
    </div>
  )
}
