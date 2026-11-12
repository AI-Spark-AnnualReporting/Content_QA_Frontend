'use client'
import { MyTickets } from '@/components/tickets/Tickets'
import { MOCK } from '@/lib/mockMode'

/** /tickets : open tickets assigned to you or waiting for your sign-off. */
export default function MyTicketsPage() {
  return MOCK ? null : <MyTickets />
}
