'use client'
import { useRef, useState } from 'react'
import { fileKind, inputAccept, KIND_NAME, refusal } from '@/lib/files'
import { fileSize } from '@/lib/format'
import type { FileFormat } from '@/types'
import { FileTag } from './primitives'

const UploadIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="drop-icon" aria-hidden>
    <path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
)

/** A file field: drop or browse, checked by name and size before anything is uploaded. */
export function Dropzone({
  file,
  onChange,
  accept,
  maxMb,
  title,
  hint,
  error,
  onError,
  label,
}: {
  file: File | null
  onChange: (f: File | null) => void
  accept: FileFormat[]
  maxMb: number
  title: string
  hint: string
  /** A problem with this field (a refused file here, or the server's 400 about it). */
  error: string | null
  onError: (e: string | null) => void
  label: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  function take(f: File | undefined | null) {
    if (!f) return
    const why = refusal(f, accept, maxMb)
    if (why) {
      onError(why)
      return
    }
    onError(null)
    onChange(f)
  }

  const kind = file ? (fileKind(file) ?? 'docx') : 'docx'
  return (
    <div className="dz-field">
      <input
        ref={input}
        type="file"
        accept={inputAccept(accept)}
        hidden
        aria-label={label}
        onChange={(e) => {
          take(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {file ? (
        <div className="dz-file">
          <FileTag kind={kind} big />
          <div className="dz-file-info">
            <div className="dz-file-name" title={file.name}>
              {file.name}
            </div>
            <div className="dz-file-meta">
              {KIND_NAME[kind]} · {fileSize(file.size)}
            </div>
          </div>
          <button type="button" className="btn-quiet" onClick={() => onChange(null)}>
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-label={label}
          className={`dz ${over ? 'dz-over' : ''} ${error ? 'dz-error' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            take(e.dataTransfer.files[0])
          }}
        >
          <UploadIcon />
          <span className="dz-text">
            <span className="dz-title">{title}</span>
            <span className="dz-hint">{hint}</span>
          </span>
        </button>
      )}
      {error && (
        <div role="alert" className="field-err">
          {error}
        </div>
      )}
    </div>
  )
}
