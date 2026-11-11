'use client'
import { Companies } from '@/components/companies/Companies'
import { MOCK } from '@/lib/mockMode'

/** / : the client companies (mock mode shows quick compare only). */
export default function CompaniesPage() {
  return MOCK ? null : <Companies />
}
