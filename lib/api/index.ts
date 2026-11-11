// Every name the Vite app's src/api.ts exported, from one place (`@/lib/api`).
export { ApiError } from './client'
export { getConfig, type AppConfig } from './config'
export { CompareError, cancelJob, followJob, peekJob, type CompareErrorKind, type JobProgress } from './jobs'
export { compareDocs, compareDocUrl } from './compare'
export {
  createCompany,
  deleteCompany,
  getCompany,
  listCompanies,
  renameCompany,
  type CompanyCard,
  type CompanyRef,
} from './companies'
export {
  addVersion,
  createProject,
  deleteProject,
  deleteVersion,
  getProject,
  listProjects,
  updateProject,
  type Project,
  type ProjectCard,
  type Target,
  type Version,
} from './projects'
export {
  deleteCheck,
  getCheck,
  saveTriage,
  startCheck,
  type Check,
  type CheckInput,
  type CheckSummary,
  type CheckView,
  type TriageData,
} from './checks'
