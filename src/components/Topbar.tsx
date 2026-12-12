import { Cpu, Loader2, Menu, PanelRightOpen, Plus } from 'lucide-react'
import { useApp } from '../store'

export function Topbar() {
  const view = useApp((state) => state.view)
  const demo = useApp((state) => state.demo)
  const chat = useApp((state) => state.chats.find((entry) => entry.id === state.activeChatId))
  const installed = useApp((state) => state.installed)
  const engineStatus = useApp((state) => state.engineStatus)
  const downloads = useApp((state) => state.downloads)
  const generating = useApp((state) => state.generatingChatId !== null)
  const resolveModel = useApp((state) => state.resolveModel)
  const activateModel = useApp((state) => state.activateModel)
  const newChat = useApp((state) => state.newChat)
  const setView = useApp((state) => state.setView)
  const setSidebarOpen = useApp((state) => state.setSidebarOpen)
  const setPanelOpen = useApp((state) => state.setPanelOpen)

  const model = chat ? resolveModel(chat.modelId) : undefined
  const loadedName = resolveModel(engineStatus.loadedModelId ?? '')?.name
  const activeDownload = Object.values(downloads).find((entry) => entry.status === 'downloading')
  const downloadPercent =
    activeDownload && activeDownload.total > 0 ? Math.round((activeDownload.loaded / activeDownload.total) * 100) : 0
  const loadPercent = Math.round((engineStatus.loadProgress ?? 0) * 100)
  const selectedModel = chat && installed.some((entry) => entry.modelId === chat.modelId) ? chat.modelId : ''

  const title = view === 'chat' ? (chat?.title ?? 'New chat') : view === 'models' ? 'Models' : 'Settings'
  const subtitle =
    view === 'chat'
      ? model
        ? `${model.name} · ${model.quant}`
        : 'No model selected'
      : view === 'models'
        ? 'Download once, chat offline'
        : 'Make it yours'

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn only-mobile"
        aria-label="Open chats"
        onClick={() => setSidebarOpen(true)}
      >
        <Menu size={19} />
      </button>

      <div className="top-title">
        <h1>
          {title}
          {demo ? <span className="demo-badge">Demo</span> : null}
        </h1>
        <p>{subtitle}</p>
      </div>

      {view === 'chat' ? (
        <select
          className="model-select"
          aria-label="Model"
          value={selectedModel}
          disabled={generating || engineStatus.loadingModelId != null}
          onChange={(event) => {
            const value = event.target.value
            if (value === '__manage') {
              setView('models')
              return
            }
            if (value) void activateModel(value)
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
      ) : null}

      <div
        className="status-pill"
        data-state={engineStatus.loadingModelId ? 'busy' : engineStatus.loadedModelId ? 'ready' : 'idle'}
      >
        {engineStatus.loadingModelId ? (
          <>
            <Loader2 size={13} className="spin" />
            <span>Loading {loadPercent}%</span>
          </>
        ) : engineStatus.loadedModelId ? (
          <>
            <span className="dot ok" />
            <span>{loadedName ?? 'Model'} ready</span>
          </>
        ) : activeDownload ? (
          <>
            <Loader2 size={13} className="spin" />
            <span>Downloading {downloadPercent}%</span>
          </>
        ) : (
          <>
            <Cpu size={13} />
            <span>CPU only</span>
          </>
        )}
      </div>

      <button
        type="button"
        className="icon-btn"
        aria-label="New chat"
        title="New chat"
        onClick={() => void newChat()}
      >
        <Plus size={18} />
      </button>

      {view === 'chat' ? (
        <button
          type="button"
          className="icon-btn only-panel-toggle"
          aria-label="Open chat settings"
          title="Chat settings"
          onClick={() => setPanelOpen(true)}
        >
          <PanelRightOpen size={18} />
        </button>
      ) : null}
    </header>
  )
}
