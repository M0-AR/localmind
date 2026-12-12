import { FileDown, RotateCcw, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { DEFAULT_SYSTEM_PROMPT } from '../catalog'
import { useApp } from '../store'
import type { Accent, ThemeMode } from '../types'
import { RangeField, Segmented } from './Controls'
import { Logo } from './Logo'

const RAM_OPTIONS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64]
const CONTEXT_OPTIONS = [2048, 4096, 8192, 16384, 32768]
const TOKEN_OPTIONS = [128, 256, 512, 768, 1024, 1536, 2048]

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const ACCENTS: Accent[] = ['amber', 'teal', 'plum', 'blue']

export function SettingsView() {
  const settings = useApp((state) => state.settings)
  const device = useApp((state) => state.device)
  const setSettings = useApp((state) => state.setSettings)
  const setDeviceRam = useApp((state) => state.setDeviceRam)
  const exportData = useApp((state) => state.exportData)
  const importData = useApp((state) => state.importData)
  const clearChats = useApp((state) => state.clearChats)
  const clearModels = useApp((state) => state.clearModels)
  const resetApp = useApp((state) => state.resetApp)

  const fileInput = useRef<HTMLInputElement>(null)
  const cores = navigator.hardwareConcurrency || 4
  const ramOptions = Array.from(new Set([...RAM_OPTIONS, Math.round(device.ramGB)])).sort((a, b) => a - b)

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-lead">
          <h1>Make it yours.</h1>
          <p>Defaults for new chats, appearance, and your data. Everything here stays on this device.</p>
        </div>

        <section className="card">
          <h2>Device</h2>
          <div className="device-line">
            <span>
              {device.platform === 'web' ? 'Browser' : device.platform === 'ios' ? 'iOS' : 'Android'}
              {device.model && device.platform !== 'web' ? ` · ${device.model}` : ''}
              {device.osVersion ? ` · ${device.osVersion}` : ''}
            </span>
            <label className="ram-pick">
              <span>RAM</span>
              <select value={Math.round(device.ramGB)} onChange={(event) => setDeviceRam(Number(event.target.value))}>
                {ramOptions.map((value) => (
                  <option key={value} value={value}>
                    {value} GB
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="hint">The RAM number only feeds fit estimates. It is never uploaded.</p>
        </section>

        <section className="card">
          <h2>Model defaults</h2>
          <p className="hint">New chats start with these values. Each chat can override them from its settings panel.</p>

          <RangeField
            label="Temperature"
            value={settings.temperature}
            min={0}
            max={2}
            step={0.05}
            format={(value) => value.toFixed(2)}
            onChange={(value) => setSettings({ temperature: value })}
          />
          <RangeField
            label="Top-p"
            value={settings.topP}
            min={0}
            max={1}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onChange={(value) => setSettings({ topP: value })}
          />
          <RangeField
            label="Top-k"
            value={settings.topK}
            min={0}
            max={100}
            step={1}
            onChange={(value) => setSettings({ topK: value })}
          />
          <RangeField
            label="Repeat penalty"
            value={settings.repeatPenalty}
            min={1}
            max={1.5}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onChange={(value) => setSettings({ repeatPenalty: value })}
          />

          <div className="field-row">
            <label className="field">
              <span className="field-label">Max reply tokens</span>
              <select
                value={settings.defaultMaxTokens}
                onChange={(event) => setSettings({ defaultMaxTokens: Number(event.target.value) })}
              >
                {TOKEN_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Context length</span>
              <select
                value={settings.defaultContext}
                onChange={(event) => setSettings({ defaultContext: Number(event.target.value) })}
              >
                {CONTEXT_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <RangeField
            label="CPU threads"
            value={settings.threads}
            min={1}
            max={16}
            step={1}
            hint={`This device reports ${cores} logical cores. Fewer threads can keep the UI smoother.`}
            onChange={(value) => setSettings({ threads: value })}
          />
        </section>

        <section className="card">
          <h2>Default system prompt</h2>
          <textarea
            rows={5}
            value={settings.systemPrompt}
            onChange={(event) => setSettings({ systemPrompt: event.target.value })}
          />
          <div>
            <button
              type="button"
              className="btn ghost small"
              onClick={() => setSettings({ systemPrompt: DEFAULT_SYSTEM_PROMPT })}
            >
              <RotateCcw size={13} /> Reset to default
            </button>
          </div>
        </section>

        <section className="card">
          <h2>Appearance</h2>
          <div className="field">
            <span className="field-label">Theme</span>
            <Segmented
              label="Theme"
              value={settings.theme}
              options={THEMES}
              onChange={(value) => setSettings({ theme: value })}
            />
          </div>
          <div className="field">
            <span className="field-label">Accent</span>
            <div className="swatches">
              {ACCENTS.map((accent) => (
                <button
                  key={accent}
                  type="button"
                  className="swatch"
                  data-accent={accent}
                  data-active={settings.accent === accent}
                  aria-label={accent}
                  title={accent}
                  onClick={() => setSettings({ accent })}
                />
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Text size</span>
            <Segmented
              label="Text size"
              value={settings.fontScale}
              options={[
                { value: 's', label: 'Small' },
                { value: 'm', label: 'Medium' },
                { value: 'l', label: 'Large' },
              ]}
              onChange={(value) => setSettings({ fontScale: value })}
            />
          </div>
        </section>

        <section className="card">
          <h2>Your data</h2>
          <div className="button-row">
            <button type="button" className="btn small" onClick={exportData}>
              <FileDown size={14} /> Export chats
            </button>
            <button type="button" className="btn small" onClick={() => fileInput.current?.click()}>
              <Upload size={14} /> Import
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importData(file)
                event.target.value = ''
              }}
            />
          </div>
          <div className="button-row">
            <button
              type="button"
              className="btn ghost small danger"
              onClick={() => {
                if (window.confirm('Delete every chat on this device?')) void clearChats()
              }}
            >
              <Trash2 size={13} /> Clear chats
            </button>
            <button
              type="button"
              className="btn ghost small danger"
              onClick={() => {
                if (window.confirm('Delete every downloaded model from this device?')) void clearModels()
              }}
            >
              <Trash2 size={13} /> Clear model cache
            </button>
            <button
              type="button"
              className="btn ghost small danger"
              onClick={() => {
                if (window.confirm('Reset LocalMind? Chats, settings and downloaded models will be deleted.'))
                  void resetApp()
              }}
            >
              Reset app
            </button>
          </div>
          <p className="hint">Exports are plain JSON or Markdown files written straight to your device.</p>
        </section>

        <section className="card about-card">
          <div className="about-row">
            <Logo size={30} />
            <div>
              <strong>LocalMind</strong>
              <span>Version 0.1.0 · MIT License</span>
            </div>
            <span className="badge">
              <ShieldCheck size={13} /> 100% on-device
            </span>
          </div>
          <p>
            Chats, settings and model files stay on this device. There are no accounts, no telemetry and no cloud
            calls. On the web, llama.cpp runs through WebAssembly; on phones the same engine runs natively.
          </p>
        </section>
      </div>
    </div>
  )
}
