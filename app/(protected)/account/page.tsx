'use client'
import { Account } from '@/components/auth/Account'
import { MOCK } from '@/lib/mockMode'

/** /account : your name, email and password. */
export default function AccountPage() {
  return MOCK ? null : <Account />
}
