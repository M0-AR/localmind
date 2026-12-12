import { Boxes, MessageSquare, Pencil, Plus, Settings, ShieldCheck, Trash2 } from 'lucide-react'
import { formatBytes, relativeTime } from '../lib/text'
import { useApp } from '../store'
import { Logo } from './Logo'

export function Sidebar() {
  const chats = useApp((state) => state.chats)
  const activeChatId = useApp((state) => state.activeChatId)
  const installed = useApp((state) => state.installed)
  const view = useApp((state) => state.view)
  const sidebarOpen = useApp((state) => state.sidebarOpen)
  const generatingChatId = useApp((state) => state.generatingChatId)
  const newChat = useApp((state) => state.newChat)
  const selectChat = useApp((state) => state.selectChat)
  const deleteChat = useApp((state) => state.deleteChat)
  const renameChat = useApp((state) => state.renameChat)
  const setView = useApp((state) => state.setView)
  const setSidebarOpen = useApp((state) => state.setSidebarOpen)

  const ordered = [...chats].sort((a, b) => b.updatedAt - a.updatedAt)
  const stored = installed.reduce((total, entry) => total + entry.sizeBytes, 0)

  const go = (next: 'models' | 'settings') => {
    setView(next)
    setSidebarOpen(false)
  }

  const rename = (id: string, current: string) => {
    const title = window.prompt('Rename chat', current)
    if (title != null) renameChat(id, title)
  }

  const remove = (id: string, title: string, count: number) => {
    if (count > 0 && !window.confirm(`Delete “${title}”?`)) return
    void deleteChat(id)
  }

  return (
    <aside className="sidebar" data-open={sidebarOpen}>
      <div className="brand">
        <span className="brand-mark">
          <Logo size={26} />
        </span>
        <span className="brand-text">
          <strong>LocalMind</strong>
          <small>private by design</small>
        </span>
      </div>

      <button
        type="button"
        className="btn primary new-chat"
        onClick={() => {
          void newChat()
          setSidebarOpen(false)
        }}
      >
        <Plus size={17} /> New chat
      </button>

      <div className="chat-list">
        {ordered.length === 0 ? (
          <p className="side-empty">No chats yet.</p>
        ) : (
          ordered.map((chat) => (
            <div key={chat.id} className="chat-item" data-active={chat.id === activeChatId}>
              <button type="button" className="chat-link" onClick={() => selectChat(chat.id)}>
                <MessageSquare size={15} />
                <span className="chat-title">{chat.title}</span>
                {generatingChatId === chat.id ? (
                  <span className="spinner-dot" aria-label="Generating" />
                ) : (
                  <span className="chat-time">{relativeTime(chat.updatedAt)}</span>
                )}
              </button>
              <div className="chat-tools">
                <button
                  type="button"
                  className="icon-btn tiny"
                  title="Rename chat"
                  onClick={() => rename(chat.id, chat.title)}
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn tiny"
                  title="Delete chat"
                  onClick={() => remove(chat.id, chat.title, chat.messages.length)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="side-foot">
        <button type="button" className="nav-btn" data-active={view === 'models'} onClick={() => go('models')}>
          <Boxes size={16} /> Models <span className="nav-badge">{installed.length}</span>
        </button>
        <button type="button" className="nav-btn" data-active={view === 'settings'} onClick={() => go('settings')}>
          <Settings size={16} /> Settings
        </button>
        <div className="side-note">
          <ShieldCheck size={14} />
          <span>On-device · {formatBytes(stored)} stored</span>
        </div>
      </div>
    </aside>
  )
}
