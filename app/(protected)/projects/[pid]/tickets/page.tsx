'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { Tickets } from '@/components/tickets/Tickets'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /projects/:pid/tickets : the tickets of one project. */
export default function TicketsPage({ params }: { params: Promise<{ pid: string }> }) {
  const { pid } = use(params)
  if (!SEG_RE.test(pid)) return MOCK ? null : <Companies />
  return <Tickets key={pid} pid={pid} />
}
