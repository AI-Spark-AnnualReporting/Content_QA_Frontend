'use client'
import type { ReactNode } from 'react'
import { TAG, type TagKind } from '@/lib/files'

export function Logo() {
  return (
    <>
      <img className="logo logo-light" src="/spark-logo-light.png" alt="Spark" />
      <img className="logo logo-dark" src="/spark-logo-dark.png" alt="Spark" />
    </>
  )
}

export function Switch({
  on,
  onChange,
  label,
  disabled,
}: {
  on: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!on)}>
      <span className="switch-knob" />
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="seg">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className="seg-btn"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
            e.preventDefault()
            const i = options.findIndex((x) => x.value === value)
            const n = options[(i + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]
            onChange(n.value)
            ;(e.currentTarget.parentElement?.querySelector(`[data-v="${n.value}"]`) as HTMLElement | null)?.focus()
          }}
          data-v={o.value}
          tabIndex={value === o.value ? 0 : -1}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Spinner() {
  return <span className="spinner" aria-hidden />
}

export function FileTag({ kind, big }: { kind: TagKind; big?: boolean }) {
  const t = TAG[kind]
  return (
    <span className={`tag ${t.cls} ${big ? 'tag-big' : ''}`} aria-hidden>
      {t.t}
    </span>
  )
}

export function Pill({ cls, children, title }: { cls: string; children: ReactNode; title?: string }) {
  return (
    <span className={`pill ${cls}`} title={title}>
      {children}
    </span>
  )
}
