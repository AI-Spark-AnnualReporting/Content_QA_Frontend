'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { ProjectCompare } from '@/components/projects/ProjectCompare'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /projects/:pid/compare : check a new file or web page against the source of truth. */
export default function ProjectComparePage({ params }: { params: Promise<{ pid: string }> }) {
  const { pid } = use(params)
  if (!SEG_RE.test(pid)) return MOCK ? null : <Companies />
  return <ProjectCompare key={pid} pid={pid} />
}
