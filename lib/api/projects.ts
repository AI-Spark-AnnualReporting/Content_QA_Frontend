import { apiUrl, call, json } from './client'
import type { Role } from './auth'
import type { Check } from './checks'
import type { CompanyRef } from './companies'

export interface ProjectCard {
  id: string
  name: string
  company: CompanyRef
  language: 'en' | 'ar'
  sot: { id: string; name: string; added: string } | null
  versions: number
  checks: number
  running: number
  last_activity: string
  created: string
  /** Main tickets of the project. */
  tickets?: { open: number; total: number }
}

export interface Version {
  id: string
  name: string
  size: number
  note: string
  added: string
}

export interface Target {
  id: string
  kind: 'docx' | 'pdf' | 'idml' | 'web'
  name: string
  url?: string
  size?: number
  added: string
}

export interface Project {
  id: string
  name: string
  company: CompanyRef
  language: 'en' | 'ar'
  created: string
  updated: string
  sot: string
  versions: Version[]
  targets: Target[]
  /** Newest first. */
  checks: Check[]
  tickets?: { open: number; total: number }
  /** Your role in the project's company. */
  role?: Role
}

export const listProjects = (signal?: AbortSignal) => call<{ projects: ProjectCard[] }>(apiUrl('/projects'), { signal }).then((r) => r.projects)

export function createProject(f: { name: string; company: string; language: string; note: string; file: File }) {
  const fd = new FormData()
  fd.append('name', f.name)
  fd.append('company', f.company)
  fd.append('language', f.language)
  fd.append('note', f.note)
  fd.append('file', f.file)
  return call<Project>(apiUrl('/projects'), { method: 'POST', body: fd })
}

export const getProject = (pid: string, signal?: AbortSignal) => call<Project>(apiUrl(`/projects/${pid}`), { signal })
export const updateProject = (pid: string, f: { name?: string; language?: string }) => call<Project>(apiUrl(`/projects/${pid}`), json(f))
export const deleteProject = (pid: string) => call<{ deleted: string }>(apiUrl(`/projects/${pid}`), { method: 'DELETE' })

export function addVersion(pid: string, file: File, note: string) {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('note', note)
  return call<Project>(apiUrl(`/projects/${pid}/versions`), { method: 'POST', body: fd })
}

export const deleteVersion = (pid: string, vid: string) => call<Project>(apiUrl(`/projects/${pid}/versions/${vid}`), { method: 'DELETE' })
