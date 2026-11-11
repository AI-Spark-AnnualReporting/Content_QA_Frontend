'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { CheckView } from '@/components/checks/CheckView'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /projects/:pid/checks/:cid : one saved check (results workspace with saved decisions). */
export default function CheckPage({ params }: { params: Promise<{ pid: string; cid: string }> }) {
  const { pid, cid } = use(params)
  if (!SEG_RE.test(pid) || !SEG_RE.test(cid)) return MOCK ? null : <Companies />
  return <CheckView key={`${pid}/${cid}`} pid={pid} cid={cid} />
}
