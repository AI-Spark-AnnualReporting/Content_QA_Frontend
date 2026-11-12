'use client'
import { AcceptInvite } from '@/components/auth/AcceptInvite'
import { MOCK } from '@/lib/mockMode'

/** /accept-invite?token=…&type=… */
export default function AcceptInvitePage() {
  return MOCK ? null : <AcceptInvite />
}
