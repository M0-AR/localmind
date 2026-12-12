import { Cpu, Download, ShieldCheck, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { recommendedModel } from '../catalog'
import { engine } from '../lib/engine'
import { estimateFit, fitLabel } from '../lib/fit'
import { formatBytes } from '../lib/text'
import { useApp } from '../store'
import { Logo } from './Logo'

const RAM_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32]

export function Onboarding() {
  const settings = useApp((state) => state.settings)
  const device = useApp((state) => state.device)
  const setSettings = useApp((state) => state.setSettings)
  const setView = useApp((state) => state.setView)
  const installModel = useApp((state) => state.installModel)
  const activateModel = useApp((state) => state.activateModel)

  const [ram, setRam] = useState(() => Math.max(1, Math.round(device.ramGB || settings.deviceRamGB)))
  const model = recommendedModel(ram)
  const fit = estimateFit(model, settings.defaultContext, ram, engine.kind === 'native')
  const ramOptions = Array.from(new Set([...RAM_OPTIONS, ram])).sort((a, b) => a - b)

  const start = () => {
    setSettings({ onboarded: true, deviceRamGB: ram })
    setView('chat')
    void (async () => {
      await installModel(model)
      await activateModel(model.id, true).catch(() => undefined)
    })()
  }

  const skip = () => {
    setSettings({ onboarded: true, deviceRamGB: ram })
    setView('models')
  }

  return (
    <div className="onboarding">
      <div className="onboard-card">
        <div className="onboard-brand">
          <Logo size={40} />
          <span>LocalMind</span>
        </div>
        <h1>
          Your own AI.
          <br />
          <em>On your device.</em>
        </h1>
        <p className="onboard-lead">
          A private chat app that runs small language models on your CPU. No account, no cloud, no API key.
        </p>

        <ul className="onboard-points">
          <li>
            <WifiOff size={17} />
            <div>
              <strong>Works offline</strong>
              <span>Download a model once. Chat on a plane or in airplane mode.</span>
            </div>
          </li>
          <li>
            <ShieldCheck size={17} />
            <div>
              <strong>Private by design</strong>
              <span>Every message stays in this browser or phone. Nothing is uploaded.</span>
            </div>
          </li>
          <li>
            <Cpu size={17} />
            <div>
              <strong>No GPU required</strong>
              <span>The same llama.cpp engine, running on the CPU you already own.</span>
            </div>
          </li>
        </ul>

        <div className="onboard-pick">
          <label className="field">
            <span className="field-label">How much RAM does this device have?</span>
            <select value={ram} onChange={(event) => setRam(Number(event.target.value))}>
              {ramOptions.map((value) => (
                <option key={value} value={value}>
                  {value} GB
                </option>
              ))}
            </select>
          </label>
          <div className="pick-card">
            <div>
              <span className="eyebrow">Recommended start</span>
              <strong>
                {model.name} <span className="quant">{model.quant}</span>
              </strong>
              <small>{formatBytes(model.sizeBytes)} · runs on CPU</small>
            </div>
            <span className={`fit ${fit.verdict}`}>{fitLabel(fit.verdict)}</span>
          </div>
          <p className="hint">{model.description}</p>
        </div>

        <div className="onboard-actions">
          <button type="button" className="btn primary wide" onClick={start}>
            <Download size={16} /> Download {formatBytes(model.sizeBytes)} model
          </button>
          <button type="button" className="btn ghost" onClick={skip}>
            I’ll choose a model myself
          </button>
        </div>
        <p className="onboard-foot">
          You can change the model and the RAM estimate anytime under Models and Settings.
        </p>
      </div>
    </div>
  )
}
