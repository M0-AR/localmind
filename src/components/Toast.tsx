import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { useApp } from '../store'

export function Toast() {
  const toast = useApp((state) => state.toast)
  const closeToast = useApp((state) => state.closeToast)

  if (!toast) return null
  const Icon = toast.kind === 'error' ? AlertTriangle : toast.kind === 'success' ? CheckCircle2 : Info

  return (
    <div className={`toast ${toast.kind}`} role="status">
      <Icon size={17} />
      <span>{toast.message}</span>
      <button type="button" className="icon-btn tiny" onClick={closeToast} aria-label="Dismiss">
        <X size={14} />
      </button>
    </div>
  )
}
