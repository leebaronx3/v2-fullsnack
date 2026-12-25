import { createContext, useCallback, useContext, useRef, useState } from 'react'

const ToastContext = createContext(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const show = useCallback((message, tone = 'info') => {
    clearTimeout(timer.current)
    setToast({ message, tone })
    timer.current = setTimeout(() => setToast(null), tone === 'error' ? 7000 : 3500)
  }, [])

  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-area" role="status">
        {toast && <p className={`toast toast-${toast.tone}`}>{toast.message}</p>}
      </div>
    </ToastContext>
  )
}
