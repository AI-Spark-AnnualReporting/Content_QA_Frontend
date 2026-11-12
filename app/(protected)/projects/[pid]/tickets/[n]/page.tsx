'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { TicketView } from '@/components/tickets/TicketView'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /projects/:pid/tickets/:n : one ticket (n is its number in the project, as in QA-12). */
export default function TicketPage({ params }: { params: Promise<{ pid: string; n: string }> }) {
  const { pid, n } = use(params)
  if (!SEG_RE.test(pid) || !/^[1-9]\d{0,8}$/.test(n)) return MOCK ? null : <Companies />
  return <TicketView key={`${pid}/${n}`} pid={pid} n={Number(n)} />
}
