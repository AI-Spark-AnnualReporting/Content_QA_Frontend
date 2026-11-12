'use client'
import { Login } from '@/components/auth/Login'
import { MOCK } from '@/lib/mockMode'

/** /login */
export default function LoginPage() {
  return MOCK ? null : <Login />
}
