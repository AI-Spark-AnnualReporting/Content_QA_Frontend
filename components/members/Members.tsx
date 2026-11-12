'use client'
import { useCallback, useEffect, useState } from 'react'
import { ApiError, can, inviteMember, listMembers, memberLink, removeMember, setMemberPassword, setMemberRole, type Member, type Role } from '@/lib/api'
import { Dialog } from '@/components/ui/dialog'
import { Segmented } from '@/components/ui/primitives'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { copyText } from '@/lib/export'
import { ROLE_HINT, ROLE_TEXT } from '@/lib/vocab'

const ALL: Role[] = ['pm', 'content', 'frontend']

/** A link to hand to someone: shown to copy, or to put in an email from the admin's own mail program. */
function LinkBox({ email, link, reset }: { email: string; link: string; reset: boolean }) {
  const toast = useToast()
  const subject = reset ? 'Choose a new Content QA password' : 'You are invited to Content QA'
  const body = `${reset ? 'Open this link to choose a new password' : 'Open this link to choose your password and join the team'} (it works once):\n\n${link}`
  return (
    <div className="link-box" role="status">
      <b>{reset ? `Password link for ${email}` : `Invite link for ${email}`}</b>
      <span>Send it to them. It works once.</span>
      <div className="link-row">
        <input readOnly value={link} aria-label="Link" onFocus={(e) => e.target.select()} />
        <button type="button" className="btn btn-primary" onClick={() => void copyText(link).then((ok) => toast(ok ? 'Link copied' : 'Could not copy: select the link and copy it'))}>
          Copy
        </button>
        <a className="btn" href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
          Email it
        </a>
      </div>
    </div>
  )
}

/** The team of a company: who is on it and with which role; owners and admins invite, change and remove. */
export function Members({ coid, company, onClose }: { coid: string; company: string; onClose: () => void }) {
  const toast = useToast()
  const { me, reload } = useAuth()
  const [list, setList] = useState<Member[] | null>(null)
  const [mine, setMine] = useState<Role | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('content')
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState<{ email: string; link: string; reset: boolean } | null>(null)
  /** "link": they choose their own password; "password": you set one now and they sign in at once (no email needed). */
  const [how, setHow] = useState<'link' | 'password'>('link')
  const [password, setPassword] = useState('')
  const [ready, setReady] = useState<string | null>(null)
  const [pwFor, setPwFor] = useState<{ id: string; who: string; value: string } | null>(null)

  const load = useCallback(
    () =>
      listMembers(coid).then(
        (r) => {
          setList(r.members)
          setMine(r.role)
        },
        (e) => setErr(e instanceof Error ? e.message : String(e)),
      ),
    [coid],
  )
  useEffect(() => {
    void load()
  }, [load])

  const manage = can(mine, 'manage')
  const grantable = ALL

  async function run<T>(work: () => Promise<T>, then: (v: T) => void) {
    setBusy(true)
    setErr(null)
    try {
      then(await work())
      await load()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const invite = (e: React.FormEvent) => {
    e.preventDefault()
    const to = email.trim()
    void run(
      () => inviteMember(coid, { email: to, role, name: name.trim(), password: how === 'password' ? password : undefined }),
      (r) => {
        setEmail('')
        setName('')
        setPassword('')
        setLink(r.invite_link ? { email: r.member.email, link: r.invite_link, reset: false } : null)
        setReady(r.password_set ? r.member.email : null)
        if (!r.invite_link && !r.password_set) toast(`${r.member.name || r.member.email} already has an account: added to the team, with their own password`)
      },
    )
  }

  return (
    <Dialog title={`Team of ${company}`} onClose={onClose} wide>
      {!list ? (
        <p className="muted">{err ?? 'Loading the team…'}</p>
      ) : (
        <>
          <ul className="team">
            {list.map((m) => (
              <li key={m.id} className="team-row">
                <div className="team-who">
                  <b dir="auto">{m.name || m.email}</b>
                  <span>
                    {m.email}
                    {m.id === me?.user.id && ' · you'}
                  </span>
                </div>
                {m.pending && <span className="pill v-uncertain" title="They have not opened their invite link yet">Invite not used</span>}
                {manage ? (
                  <select
                    className="team-role"
                    aria-label={`Role of ${m.name || m.email}`}
                    value={m.role}
                    disabled={busy}
                    onChange={(e) =>
                      void run(
                        () => setMemberRole(coid, m.id, e.target.value as Role),
                        () => {
                          if (m.id === me?.user.id) reload()
                        },
                      )
                    }
                  >
                    {grantable.includes(m.role) ? null : <option value={m.role}>{ROLE_TEXT[m.role]}</option>}
                    {grantable.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_TEXT[r]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="pill pill-outline" title={ROLE_HINT[m.role]}>
                    {ROLE_TEXT[m.role]}
                  </span>
                )}
                {(manage || m.id === me?.user.id) && (
                  <button type="button" className="btn btn-sm" disabled={busy} title="Type a new password: they can sign in with it at once" onClick={() => setPwFor({ id: m.id, who: m.name || m.email, value: '' })}>
                    Set password
                  </button>
                )}
                {manage && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    title={m.pending ? 'A fresh invite link' : 'A link to choose a new password'}
                    onClick={() => void run(() => memberLink(coid, m.id), (r) => setLink({ email: m.email, link: r.link, reset: r.kind === 'recovery' }))}
                  >
                    {m.pending ? 'New invite link' : 'Password link'}
                  </button>
                )}
                {(manage || m.id === me?.user.id) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger-quiet"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(m.id === me?.user.id ? `Leave the team of ${company}?` : `Remove ${m.name || m.email} from the team of ${company}?`)) return
                      void run(
                        () => removeMember(coid, m.id),
                        () => {
                          toast(m.id === me?.user.id ? 'You left the team' : 'Removed from the team')
                          if (m.id === me?.user.id) {
                            reload()
                            window.location.assign('/')
                          }
                        },
                      )
                    }}
                  >
                    {m.id === me?.user.id ? 'Leave' : 'Remove'}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {pwFor && (
            <form
              className="link-box"
              onSubmit={(e) => {
                e.preventDefault()
                const p = pwFor
                void run(
                  () => setMemberPassword(coid, p.id, p.value),
                  () => {
                    setPwFor(null)
                    toast(`New password set for ${p.who}`)
                  },
                )
              }}
            >
              <b dir="auto">New password for {pwFor.who}</b>
              <span>They can sign in with it at once. Tell them the password yourself.</span>
              <div className="link-row">
                <input type="text" autoComplete="off" value={pwFor.value} minLength={8} onChange={(e) => setPwFor({ ...pwFor, value: e.target.value })} aria-label="New password" placeholder="At least 8 characters" autoFocus />
                <button type="submit" className="btn btn-primary" disabled={busy || pwFor.value.length < 8}>
                  Save
                </button>
                <button type="button" className="btn" onClick={() => setPwFor(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          {ready && (
            <div className="link-box" role="status">
              <b>Account ready for {ready}</b>
              <span>They can sign in now with that email and the password you set. No email was sent.</span>
            </div>
          )}
          {link && <LinkBox {...link} />}
          {err && (
            <div role="alert" className="field-err">
              {err}
            </div>
          )}
          {manage ? (
            <form className="dlg-form team-invite" onSubmit={invite}>
              <h3>Invite someone</h3>
              <div className="fld-row team-fields">
                <label className="fld">
                  <span>Email</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required />
                </label>
                <label className="fld">
                  <span>Role</span>
                  <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    {grantable.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_TEXT[r]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="fld">
                <span>Name (optional)</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} dir="auto" />
              </label>
              <Segmented
                value={how}
                label="How they get in"
                onChange={setHow}
                options={[
                  { value: 'link', label: 'Send them a link' },
                  { value: 'password', label: 'Set a password now' },
                ]}
              />
              {how === 'password' && (
                <label className="fld">
                  <span>Password (at least 8 characters)</span>
                  <input type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} />
                </label>
              )}
              <p className="team-hint">
                {how === 'link'
                  ? 'You get a link to copy or email. They choose their own password.'
                  : 'The account works at once; nothing is emailed, so the address does not have to be a real inbox. Good for testing alone.'}
              </p>
              <p className="team-hint">{ROLE_TEXT[role]}: {ROLE_HINT[role].charAt(0).toLowerCase() + ROLE_HINT[role].slice(1)}.</p>
              <div className="dlg-actions">
                <button type="button" className="btn btn-lg" onClick={onClose}>
                  Done
                </button>
                <button type="submit" className="btn btn-lg btn-primary" disabled={busy || !email.trim() || (how === 'password' && password.length < 8)}>
                  {busy ? 'Working…' : how === 'password' ? 'Create account' : 'Invite'}
                </button>
              </div>
            </form>
          ) : (
            <p className="team-hint">The project manager invites people and changes roles.</p>
          )}
        </>
      )}
    </Dialog>
  )
}
