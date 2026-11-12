import { SEARCH } from '@/lib/mockMode'

/**
 * The app's routes: / (companies), /companies/:coid (a company's projects), /projects/:pid,
 * /projects/:pid/compare, /projects/:pid/checks/:cid, /projects/:pid/tickets, /projects/:pid/tickets/:n, /tickets
 * (mine), /login, /accept-invite, /quick. `parse` still reads the old hash links (#/projects/...)
 * so saved bookmarks land on the same screen; `href` returns the path plus the query string the app was opened with
 * (?mock=1...). Project ids are global, so project routes do not carry the company.
 */
export type Route =
  | { name: 'companies' }
  | { name: 'company'; coid: string }
  | { name: 'project'; pid: string }
  | { name: 'compare'; pid: string }
  | { name: 'check'; pid: string; cid: string }
  | { name: 'tickets'; pid: string }
  | { name: 'ticket'; pid: string; n: number }
  | { name: 'myTickets' }
  | { name: 'login' }
  | { name: 'account' }
  | { name: 'quick' }

const SEG = '([a-z0-9-]{1,80})'
/** One id in a path (the hash router's segment rule); an id that fails it shows the companies screen. */
export const SEG_RE = /^[a-z0-9-]{1,80}$/

export function parse(hash: string): Route {
  const h = hash.replace(/^#/, '') || '/'
  let m: RegExpMatchArray | null
  if (h === '/quick') return { name: 'quick' }
  if ((m = h.match(new RegExp(`^/companies/${SEG}$`)))) return { name: 'company', coid: m[1] }
  if ((m = h.match(new RegExp(`^/projects/${SEG}/checks/${SEG}$`)))) return { name: 'check', pid: m[1], cid: m[2] }
  if ((m = h.match(new RegExp(`^/projects/${SEG}/compare$`)))) return { name: 'compare', pid: m[1] }
  if ((m = h.match(new RegExp(`^/projects/${SEG}$`)))) return { name: 'project', pid: m[1] }
  return { name: 'companies' }
}

export function href(r: Route): string {
  switch (r.name) {
    case 'companies':
      return `/${SEARCH}`
    case 'company':
      return `/companies/${r.coid}${SEARCH}`
    case 'quick':
      return `/quick${SEARCH}`
    case 'project':
      return `/projects/${r.pid}${SEARCH}`
    case 'compare':
      return `/projects/${r.pid}/compare${SEARCH}`
    case 'check':
      return `/projects/${r.pid}/checks/${r.cid}${SEARCH}`
    case 'tickets':
      return `/projects/${r.pid}/tickets${SEARCH}`
    case 'ticket':
      return `/projects/${r.pid}/tickets/${r.n}${SEARCH}`
    case 'myTickets':
      return `/tickets${SEARCH}`
    case 'login':
      return `/login${SEARCH}`
    case 'account':
      return `/account${SEARCH}`
  }
}
