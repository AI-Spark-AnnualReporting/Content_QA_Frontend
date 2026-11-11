'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { Company } from '@/components/companies/Company'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /companies/:coid : one company's projects. */
export default function CompanyPage({ params }: { params: Promise<{ coid: string }> }) {
  const { coid } = use(params)
  if (!SEG_RE.test(coid)) return MOCK ? null : <Companies />
  return <Company key={coid} coid={coid} />
}
