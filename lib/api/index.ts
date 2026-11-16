// Every name the Vite app's src/api.ts exported, from one place (`@/lib/api`).
export { ApiError, SIGNED_OUT, getToken, renewSession } from './client'
export { acceptInvite, can, getMe, signIn, signOut, updateMe, ROLES, type Ability, type Me, type Role, type User } from './auth'
export { inviteMember, listMembers, memberLink, removeMember, setMemberPassword, setMemberRole, type Member } from './members'
export {
  addComment,
  createFixList,
  createTicket,
  deleteComment,
  editComment,
  editTicket,
  getTicket,
  listTickets,
  moveTicket,
  myTickets,
  setAssignees,
  type FixList,
  type NewTicket,
  type Person,
  type TeamPerson,
  type Ticket,
  type TicketComment,
  type TicketDetail,
  type TicketKind,
  type TicketEvent,
  type TicketPriority,
  type TicketRef,
  type TicketStatus,
} from './tickets'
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
