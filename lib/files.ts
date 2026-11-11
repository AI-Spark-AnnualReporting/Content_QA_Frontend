import type { FileFormat } from '@/types'

/** A file's kind from its name (the server also checks the bytes). */
export function fileKind(f: File): FileFormat | null {
  const n = f.name.toLowerCase()
  return n.endsWith('.docx') ? 'docx' : n.endsWith('.pdf') ? 'pdf' : n.endsWith('.idml') ? 'idml' : null
}

export const KIND_NAME: Record<FileFormat, string> = { docx: 'Word document', pdf: 'PDF', idml: 'InDesign IDML' }

export type TagKind = FileFormat | 'web'

/** The coloured file tag (W / PDF / ID / WEB). */
export const TAG: Record<TagKind, { t: string; cls: string }> = {
  docx: { t: 'W', cls: 'tag-docx' },
  pdf: { t: 'PDF', cls: 'tag-pdf' },
  idml: { t: 'ID', cls: 'tag-idml' },
  web: { t: 'WEB', cls: 'tag-web' },
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** ".docx, .pdf or .idml" */
export function extList(accept: FileFormat[]): string {
  const ext = accept.map((k) => `.${k}`)
  return ext.length > 1 ? `${ext.slice(0, -1).join(', ')} or ${ext[ext.length - 1]}` : ext[0]
}

export function inputAccept(accept: FileFormat[]): string {
  return [
    `.docx,${DOCX_MIME}`,
    accept.includes('pdf') && '.pdf,application/pdf',
    accept.includes('idml') && '.idml,application/vnd.adobe.indesign-idml-package',
  ]
    .filter(Boolean)
    .join(',')
}

/** Why a file cannot go in this field, or null when it can. */
export function refusal(f: File, accept: FileFormat[], maxMb: number): string | null {
  const kind = fileKind(f)
  if (kind && accept.includes(kind)) {
    if (f.size > maxMb * 1024 * 1024)
      return `“${f.name}” is ${(f.size / (1024 * 1024)).toFixed(1)} MB: files can be at most ${maxMb} MB.`
    return null
  }
  if (accept.length > 1) return `“${f.name}” is not a ${extList(accept)} file.`
  if (kind === 'pdf') return `“${f.name}” is a PDF. The approved document must be the Word .docx exported from Google Docs.`
  if (kind === 'idml') return `“${f.name}” is an InDesign IDML file. The approved document must be a Word .docx file.`
  return `“${f.name}” is not a .docx file.`
}
