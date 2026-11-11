/** The setup form, kept by the app across screens (so Edit, Try again and Run again work). */
export interface Form {
  mode: 'docs' | 'url'
  left: File | null
  right: File | null
  url: string
  template: 'auto' | 'none'
  aiScraper: boolean
  aiReview: boolean
}

export interface FieldErrors {
  left: string | null
  right: string | null
  url: string | null
}

export const urlOk = (u: string) => /^https?:\/\/[^\s.]+\.[^\s]+/.test(u.trim())

export function canCompare(f: Form): boolean {
  return !!f.left && (f.mode === 'docs' ? !!f.right : urlOk(f.url))
}

