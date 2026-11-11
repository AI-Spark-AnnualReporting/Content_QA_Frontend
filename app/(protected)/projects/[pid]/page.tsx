'use client'
import { use } from 'react'
import { Companies } from '@/components/companies/Companies'
import { Project } from '@/components/projects/Project'
import { MOCK } from '@/lib/mockMode'
import { SEG_RE } from '@/lib/routes'

/** /projects/:pid : versions and checks of one project. */
export default function ProjectPage({ params }: { params: Promise<{ pid: string }> }) {
  const { pid } = use(params)
  if (!SEG_RE.test(pid)) return MOCK ? null : <Companies />
  return <Project key={pid} pid={pid} />
}
