import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect } from 'react'
import { ChatView } from './components/ChatView'
import { ContextPanel } from './components/ContextPanel'
import { Logo } from './components/Logo'
import { ModelsView } from './components/ModelsView'
import { Onboarding } from './components/Onboarding'
import { SettingsView } from './components/SettingsView'
import { Sidebar } from './components/Sidebar'
import { Toast } from './components/Toast'
import { Topbar } from './components/Topbar'
import { useApp } from './store'

export default function App() {
  const ready = useApp((state) => state.ready)
  const init = useApp((state) => state.init)
  const view = useApp((state) => state.view)
  const settings = useApp((state) => state.settings)
  const sidebarOpen = useApp((state) => state.sidebarOpen)
  const panelOpen = useApp((state) => state.panelOpen)
  const setSidebarOpen = useApp((state) => state.setSidebarOpen)
  const setPanelOpen = useApp((state) => state.setPanelOpen)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let remove: (() => void) | undefined
    let cancelled = false
    void CapacitorApp.addListener('backButton', () => {
      const state = useApp.getState()
      if (state.sidebarOpen) {
        state.setSidebarOpen(false)
        return
      }
      if (state.panelOpen) {
        state.setPanelOpen(false)
        return
      }
      if (state.view !== 'chat') {
        state.setView('chat')
        return
      }
      if (state.generatingChatId) {
        void state.stop()
        return
      }
      if (Object.values(state.downloads).some((download) => download.status === 'downloading')) {
        state.toastMessage('A download is still running. Wait for it to finish.', 'info')
        return
      }
      void CapacitorApp.exitApp()
    }).then((handle) => {
      if (cancelled) {
        void handle.remove()
        return
      }
      remove = () => void handle.remove()
    })
    return () => {
      cancelled = true
      remove?.()
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.accent = settings.accent
    root.dataset.font = settings.fontScale
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const theme = settings.theme === 'system' ? (media.matches ? 'light' : 'dark') : settings.theme
      root.dataset.theme = theme
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'light' ? '#f7f2e7' : '#12100e')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [settings.theme, settings.accent, settings.fontScale])

  if (!ready) {
    return (
      <div className="splash">
        <div className="splash-mark">
          <Logo size={46} />
        </div>
        <span>LocalMind</span>
      </div>
    )
  }

  return (
    <div className={`app${view === 'chat' ? ' with-panel' : ''}`}>
      <Sidebar />
      <div className="main">
        <Topbar />
        {view === 'chat' ? <ChatView /> : view === 'models' ? <ModelsView /> : <SettingsView />}
      </div>
      {view === 'chat' ? <ContextPanel /> : null}
      <div className="scrim scrim-sidebar" data-open={sidebarOpen} onClick={() => setSidebarOpen(false)} />
      <div className="scrim scrim-panel" data-open={panelOpen} onClick={() => setPanelOpen(false)} />
      <Toast />
      {!settings.onboarded ? <Onboarding /> : null}
    </div>
  )
}
