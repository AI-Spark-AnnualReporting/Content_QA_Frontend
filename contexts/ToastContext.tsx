'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export type ShowToast = (text: string, undo?: () => void) => void

export const ToastCtx = createContext<ShowToast>(() => {})

export function useToast(): ShowToast {
  return useContext(ToastCtx)
}

interface ToastMsg {
  text: string
  undo?: () => void
  n: number
}

/** One toast at a time, bottom centre; with Undo it stays 5 s, else 2.2 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  const timer = useRef<number | null>(null)
  const show = useCallback<ShowToast>((text, undo) => {
    setMsg((m) => ({ text, undo, n: (m?.n ?? 0) + 1 }))
  }, [])
  useEffect(() => {
    if (!msg) return
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), msg.undo ? 5000 : 2200)
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [msg])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {msg && (
          <div className="toast" key={msg.n}>
            <span>{msg.text}</span>
            {msg.undo && (
              <button
                type="button"
                onClick={() => {
                  const u = msg.undo
                  setMsg(null)
                  u?.()
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  )
}
