'use client'
import { Companies } from '@/components/companies/Companies'
import { MOCK } from '@/lib/mockMode'

/** Any unknown path shows the companies screen, as the hash router did. */
export default function NotFound() {
  return MOCK ? null : <Companies />
}
