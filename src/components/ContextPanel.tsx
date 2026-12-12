import { FileDown, RefreshCw, X } from 'lucide-react'
import { DEFAULT_SYSTEM_PROMPT } from '../catalog'
import { engine } from '../lib/engine'
import { estimateFit, fitLabel } from '../lib/fit'
import { buildPrompt, formatBytes } from '../lib/text'
import { useApp } from '../store'
import { RangeField } from './Controls'

const CONTEXT_OPTIONS = [2048, 4096, 8192, 16384, 32768]

export function ContextPanel() {
  const chat = useApp((state) => state.chats.find((entry) => entry.id === state.activeChatId))
  const installed = useApp((state) => state.installed)
  const settings = useApp((state) => state.settings)
  const device = useApp((state) => state.device)
  const engineStatus = useApp((state) => state.engineStatus)
  const panelOpen = useApp((state) => state.panelOpen)
  const resolveModel = useApp((state) => state.resolveModel)
  const setPanelOpen = useApp((state) => state.setPanelOpen)
  const updateChatParams = useApp((state) => state.updateChatParams)
  const updateChatModel = useApp((state) => state.updateChatModel)
  const updateChatSystemPrompt = useApp((state) => state.updateChatSystemPrompt)
  const setView = useApp((state) => state.setView)
  const reloadModel = useApp((state) => state.reloadModel)
  const exportChat = useApp((state) => state.exportChat)

  if (!chat) return null

  const model = resolveModel(chat.modelId)
  const fit = model ? estimateFit(model, chat.params.contextLength, device.ramGB, engine.kind === 'native') : null
  const prompt = buildPrompt(
    chat.messages,
    chat.systemPrompt || settings.systemPrompt,
    chat.params.contextLength,
    chat.params.maxTokens,
  )
  const usage = chat.params.contextLength > 0 ? Math.min(1, prompt.estimatedTokens / chat.params.contextLength) : 0
  const loadedThis = engineStatus.loadedModelId === chat.modelId
  const selectedModel = installed.some((entry) => entry.modelId === chat.modelId) ? chat.modelId : ''

  return (
    <aside className="context-panel" data-open={panelOpen}>
      <header className="panel-head">
        <div>
          <h2>Chat settings</h2>
          <p>{chat.messages.length} messages</p>
        </div>
        <button type="button" className="icon-btn" aria-label="Close panel" onClick={() => setPanelOpen(false)}>
          <X size={16} />
        </button>
      </header>

      <div className="panel-body">
        <div className="field">
          <span className="field-label">Model</span>
          <select
            value={selectedModel}
            onChange={(event) => {
              const value = event.target.value
              if (value === '__manage') {
                setView('models')
                return
              }
              if (value) updateChatModel(chat.id, value)
            }}
          >
            {!selectedModel ? <option value="">No model</option> : null}
            {installed.map((entry) => (
              <option key={entry.modelId} value={entry.modelId}>
                {entry.model.name} · {entry.model.quant}
              </option>
            ))}
            <option value="__manage">Manage models…</option>
          </select>
          <p className="hint">The model loads automatically when you send the next message.</p>
        </div>

        {fit ? (
          <div className="fit-card" data-verdict={fit.verdict}>
            <div className="fit-row">
              <span>Estimated peak</span>
              <strong>{formatBytes(fit.peak)}</strong>
            </div>
            <div className="fit-row">
              <span>Device budget</span>
              <span>{formatBytes(fit.budget)}</span>
            </div>
            <div className="fit-row">
              <span>Verdict</span>
              <span className={`fit ${fit.verdict}`}>{fitLabel(fit.verdict)}</span>
            </div>
          </div>
        ) : null}

        <div className="field">
          <div className="field-head">
            <span className="field-label">Context used</span>
            <span className="field-value">
              ≈ {prompt.estimatedTokens} / {chat.params.contextLength}
            </span>
          </div>
          <div className="progress">
            <span style={{ width: `${Math.round(usage * 100)}%` }} />
          </div>
        </div>

        <div className="field">
          <span className="field-label">System prompt</span>
          <textarea
            rows={4}
            value={chat.systemPrompt}
            placeholder={settings.systemPrompt}
            onChange={(event) => updateChatSystemPrompt(chat.id, event.target.value)}
          />
          <button
            type="button"
            className="link-btn"
            onClick={() => updateChatSystemPrompt(chat.id, DEFAULT_SYSTEM_PROMPT)}
          >
            Use default prompt
          </button>
        </div>

        <RangeField
          label="Temperature"
          value={chat.params.temperature}
          min={0}
          max={2}
          step={0.05}
          format={(value) => value.toFixed(2)}
          onChange={(value) => updateChatParams(chat.id, { temperature: value })}
        />
        <RangeField
          label="Top-p"
          value={chat.params.topP}
          min={0}
          max={1}
          step={0.01}
          format={(value) => value.toFixed(2)}
          onChange={(value) => updateChatParams(chat.id, { topP: value })}
        />
        <RangeField
          label="Top-k"
          value={chat.params.topK}
          min={0}
          max={100}
          step={1}
          onChange={(value) => updateChatParams(chat.id, { topK: value })}
        />
        <RangeField
          label="Repeat penalty"
          value={chat.params.repeatPenalty}
          min={1}
          max={1.5}
          step={0.01}
          format={(value) => value.toFixed(2)}
          onChange={(value) => updateChatParams(chat.id, { repeatPenalty: value })}
        />

        <div className="field">
          <div className="field-head">
            <span className="field-label">Max reply tokens</span>
            <span className="field-value">{chat.params.maxTokens}</span>
          </div>
          <input
            type="range"
            aria-label="Max reply tokens"
            min={64}
            max={2048}
            step={64}
            value={chat.params.maxTokens}
            onChange={(event) => updateChatParams(chat.id, { maxTokens: Number(event.target.value) })}
          />
        </div>

        <div className="field">
          <span className="field-label">Context length</span>
          <select
            value={chat.params.contextLength}
            onChange={(event) => updateChatParams(chat.id, { contextLength: Number(event.target.value) })}
          >
            {CONTEXT_OPTIONS.filter((value) => !model || value <= model.contextTrain).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <p className="hint">Context changes apply the next time the model is reloaded.</p>
        </div>

        <div className="panel-actions">
          <button type="button" className="btn small" disabled={!loadedThis} onClick={() => void reloadModel()}>
            <RefreshCw size={14} /> Reload model
          </button>
          <button type="button" className="btn ghost small" onClick={() => exportChat(chat.id)}>
            <FileDown size={14} /> Export chat
          </button>
        </div>
      </div>
    </aside>
  )
}
