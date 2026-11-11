/** Small formatting helpers shared by every screen. */

export function nf(n: number): string {
  return n.toLocaleString('en-US')
}

/** "8 s", "1 min 05 s". */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s} s`
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
}

/** "3", "2–4", "2–4, 9": 1-based page numbers, runs shortened. */
export function pageList(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b)
  const runs: string[] = []
  for (let i = 0; i < sorted.length; ) {
    let j = i
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++
    runs.push(j > i ? `${sorted[i]}–${sorted[j]}` : `${sorted[i]}`)
    i = j + 1
  }
  return runs.join(', ')
}

export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${nf(n)} ${n === 1 ? one : many}`
}

/** Shorten to n characters with an ellipsis. */
export function short(t: string, n: number): string {
  const s = t.trim()
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}
