import { Cpu, Download, ExternalLink, MessageSquare, Play, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { CATALOG, recommendedModel } from '../catalog'
import { engine } from '../lib/engine'
import { estimateFit, fitLabel, speedLabel } from '../lib/fit'
import { openExternal } from '../lib/links'
import { formatBytes } from '../lib/text'
import { useApp } from '../store'
import type { ModelDef } from '../types'

const RAM_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64]

function contextLabel(tokens: number): string {
  if (tokens >= 1024) return `${Math.round(tokens / 1024)}K`
  return `${tokens}`
}

export function ModelsView() {
  const customModels = useApp((state) => state.customModels)
  const device = useApp((state) => state.device)
  const setDeviceRam = useApp((state) => state.setDeviceRam)
  const addCustomModel = useApp((state) => state.addCustomModel)
  const installed = useApp((state) => state.installed)
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')

  const ramOptions = Array.from(new Set([...RAM_OPTIONS, Math.round(device.ramGB)])).sort((a, b) => a - b)
  const platformLabel =
    device.platform === 'web' ? 'This browser' : device.platform === 'ios' ? 'iPhone or iPad' : 'Android device'

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-lead">
          <h1>Small models. Big privacy.</h1>
          <p>
            Download a model once and chat offline forever. Everything runs on your CPU — no GPU, no account, no
            cloud calls.
          </p>
        </div>

        <section className="card device-card">
          <div className="device-icon">
            <Cpu size={20} />
          </div>
          <div className="device-info">
            <h2>{platformLabel}</h2>
            <p>
              {device.platform === 'web' ? 'WebAssembly' : device.model || 'Mobile'}
              {device.osVersion ? ` · ${device.osVersion}` : ''} · CPU only
            </p>
          </div>
          <label className="ram-pick">
            <span>Device RAM</span>
            <select value={Math.round(device.ramGB)} onChange={(event) => setDeviceRam(Number(event.target.value))}>
              {ramOptions.map((value) => (
                <option key={value} value={value}>
                  {value} GB
                </option>
              ))}
            </select>
          </label>
        </section>
        <p className="page-note">
          RAM is only used to estimate whether a model fits. Nothing is measured, uploaded or shared.
        </p>

        <section className="section">
          <header className="section-head">
            <h2>Catalog</h2>
            <span>
              {installed.length} on this device · {CATALOG.length} to choose from
            </span>
          </header>
          <div className="cards">
            {CATALOG.map((model) => (
              <ModelCard key={model.id} model={model} />
            ))}
          </div>
        </section>

        <section className="section">
          <header className="section-head">
            <h2>Your links</h2>
            <span>{customModels.length} custom</span>
          </header>

          <form
            className="card custom-form"
            onSubmit={(event) => {
              event.preventDefault()
              void addCustomModel(url, name).then((added) => {
                if (!added) return
                setUrl('')
                setName('')
              })
            }}
          >
            <div className="field">
              <span className="field-label">Add a GGUF model by direct link</span>
              <input
                type="url"
                required
                placeholder="https://huggingface.co/…/model.gguf"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
            </div>
            <div className="custom-row">
              <div className="field">
                <span className="field-label">Display name (optional)</span>
                <input
                  type="text"
                  placeholder="My model"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <button type="submit" className="btn primary">
                Add link
              </button>
            </div>
            <p className="hint">
              The link must point straight to a single .gguf file over https. Chat templates come from the model
              file itself.
            </p>
          </form>

          {customModels.length > 0 ? (
            <div className="cards">
              {customModels.map((model) => (
                <ModelCard key={model.id} model={model} isCustom />
              ))}
            </div>
          ) : (
            <p className="side-empty">No custom links yet.</p>
          )}
        </section>

        <p className="page-note">
          Model weights are downloaded from their original publishers and cached on this device. Licenses and
          attribution are linked on each card.
        </p>
      </div>
    </div>
  )
}

function ModelCard({ model, isCustom = false }: { model: ModelDef; isCustom?: boolean }) {
  const installed = useApp((state) => state.installed)
  const downloads = useApp((state) => state.downloads)
  const engineStatus = useApp((state) => state.engineStatus)
  const settings = useApp((state) => state.settings)
  const device = useApp((state) => state.device)
  const installModel = useApp((state) => state.installModel)
  const activateModel = useApp((state) => state.activateModel)
  const deleteModel = useApp((state) => state.deleteModel)
  const removeCustomModel = useApp((state) => state.removeCustomModel)
  const setView = useApp((state) => state.setView)

  const record = installed.find((entry) => entry.modelId === model.id)
  const download = downloads[model.id]
  const loaded = engineStatus.loadedModelId === model.id
  const loading = engineStatus.loadingModelId === model.id
  const anyLoading = engineStatus.loadingModelId != null
  const anyDownloading = Object.values(downloads).some((entry) => entry.status === 'downloading')
  const busy = anyLoading || anyDownloading
  const recommended = recommendedModel(device.ramGB).id === model.id
  const fit = estimateFit(model, settings.defaultContext, device.ramGB, engine.kind === 'native')

  const webProgress = loading && engineStatus.loadProgress != null ? engineStatus.loadProgress : null
  const nativeProgress =
    download && download.status === 'downloading' && download.total > 0
      ? download.loaded / download.total
      : null
  const progress = webProgress ?? nativeProgress

  return (
    <article className={`model-card${recommended ? ' recommended' : ''}${loaded ? ' loaded' : ''}`}>
      <div className="model-card-head">
        <div>
          <h3>
            {model.name} <span className="quant">{model.quant}</span>
          </h3>
          <p className="vendor">
            {model.vendor}
            {isCustom ? ' · direct link' : ` · ${model.license}`}
          </p>
        </div>
        <span className={`fit ${fit.verdict}`}>{fitLabel(fit.verdict)}</span>
      </div>

      {recommended ? <span className="ribbon">Recommended for this device</span> : null}

      <p className="model-desc">{model.description}</p>

      {model.tags.length > 0 ? (
        <div className="tags">
          {model.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      ) : null}

      <dl className="specs">
        <div>
          <dt>Size</dt>
          <dd>{model.sizeBytes > 0 ? formatBytes(model.sizeBytes) : 'Unknown'}</dd>
        </div>
        <div>
          <dt>Context</dt>
          <dd>{contextLabel(model.contextTrain)}</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>{speedLabel(model.speed)}</dd>
        </div>
      </dl>

      {progress != null ? (
        <div className="progress-wrap">
          <div className="progress">
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <span className="progress-text">
            {Math.round(progress * 100)}% {loading ? 'loading' : 'downloading'}…
          </span>
        </div>
      ) : null}

      <div className="model-actions">
        {progress != null ? (
          <span className="progress-text">Hang tight, this stays on your device.</span>
        ) : loaded ? (
          <button type="button" className="btn primary small" onClick={() => setView('chat')}>
            <MessageSquare size={14} /> Chat
          </button>
        ) : record ? (
          <button
            type="button"
            className="btn primary small"
            disabled={anyLoading}
            onClick={() => {
              setView('chat')
              void activateModel(model.id)
            }}
          >
            <Play size={14} /> Use
          </button>
        ) : (
          <button type="button" className="btn primary small" disabled={busy} onClick={() => void installModel(model)}>
            <Download size={14} /> {download?.status === 'error' ? 'Retry' : 'Download'}
          </button>
        )}

        {record ? (
          <button
            type="button"
            className="btn ghost small danger"
            disabled={busy}
            onClick={() => {
              if (!window.confirm(`Delete ${model.name} from this device?`)) return
              void deleteModel(model.id)
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        ) : isCustom ? (
          <button type="button" className="btn ghost small" onClick={() => void removeCustomModel(model.id)}>
            <X size={14} /> Remove
          </button>
        ) : (
          <a
            className="btn ghost small"
            href={model.licenseUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => {
              event.preventDefault()
              void openExternal(model.licenseUrl)
            }}
          >
            License <ExternalLink size={12} />
          </a>
        )}
      </div>

      {download?.status === 'error' ? <p className="card-error">{download.error}</p> : null}
      {fit.verdict === 'wont' ? (
        <p className="card-warn">
          This may not fit in {device.ramGB} GB of RAM. A smaller model or a shorter context is safer.
        </p>
      ) : null}
      {model.note ? <p className="hint">{model.note}</p> : null}
    </article>
  )
}
