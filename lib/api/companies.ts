import { apiUrl, call, json, post } from './client'
import type { Role } from './auth'
import type { ProjectCard } from './projects'

/* ---------------------------------------------------------------- companies and projects (stored by the backend) */

export interface CompanyRef {
  id: string
  name: string
}

export interface CompanyCard {
  id: string
  name: string
  projects: number
  running: number
  last_activity: string
  created: string
  /** Your role in this company. */
  role?: Role
}

export const listCompanies = (signal?: AbortSignal) => call<{ companies: CompanyCard[] }>(apiUrl('/companies'), { signal }).then((r) => r.companies)
export const createCompany = (name: string) => call<CompanyCard>(apiUrl('/companies'), post({ name }))
export const getCompany = (coid: string, signal?: AbortSignal) => call<{ company: CompanyCard; projects: ProjectCard[] }>(apiUrl(`/companies/${coid}`), { signal })
export const renameCompany = (coid: string, name: string) => call<CompanyCard>(apiUrl(`/companies/${coid}`), json({ name }))
export const deleteCompany = (coid: string) => call<{ deleted: string }>(apiUrl(`/companies/${coid}`), { method: 'DELETE' })
