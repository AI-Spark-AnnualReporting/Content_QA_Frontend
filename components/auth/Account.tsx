'use client'
import { useState } from 'react'
import { ApiError, updateMe } from '@/lib/api'
import { Header } from '@/components/layout/Header'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { PasswordInput } from './PasswordInput'
import { ROLE_TEXT } from '@/lib/vocab'

/** /account : your name, sign-in email and password. */
export function Account() {
  const { me, setMe } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(me?.user.name ?? '')
  const [email, setEmail] = useState(me?.user.email ?? '')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [current, setCurrent] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!me) return null

  const nameChanged = name.trim() !== me.user.name
  const emailChanged = email.trim().toLowerCase() !== me.user.email.toLowerCase()
  const passwordChanged = next.length > 0
  const needsCurrent = emailChanged || passwordChanged
  const changed = nameChanged || emailChanged || passwordChanged
  const problem =
    !name.trim()
      ? 'Your name cannot be empty'
      : passwordChanged && next.length < 8
        ? 'Use a password of at least 8 characters'
        : passwordChanged && next !== again
          ? 'The two new passwords are not the same'
          : null
  const ready = changed && !problem && (!needsCurrent || !!current) && !busy

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setErr(null)
    try {
      const v = await updateMe({
        ...(nameChanged ? { name: name.trim() } : {}),
        ...(emailChanged ? { email: email.trim() } : {}),
        ...(passwordChanged ? { new_password: next } : {}),
        ...(needsCurrent ? { current_password: current } : {}),
      })
      setMe(v)
      setName(v.user.name)
      setEmail(v.user.email)
      setNext('')
      setAgain('')
      setCurrent('')
      toast(emailChanged ? `Saved. Sign in with ${v.user.email} from now on` : passwordChanged ? 'Saved. Use your new password next time you sign in' : 'Saved')
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Header crumbs={[{ label: 'Account settings' }]} current={null} />
      <main className="screen">
        <div className="page acct">
          <div className="page-head">
            <div className="page-head-main">
              <h1>Account settings</h1>
              <p>Your name, the email you sign in with, and your password.</p>
            </div>
          </div>
          <form className="card acct-card dlg-form" onSubmit={(e) => void save(e)}>
            <label className="fld">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={160} dir="auto" autoComplete="name" required />
            </label>
            <label className="fld">
              <span>Email (you sign in with it)</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
            </label>
            <div className="acct-sep" />
            <label className="fld">
              <span>New password (leave empty to keep the one you have)</span>
              <PasswordInput value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} />
            </label>
            {passwordChanged && (
              <label className="fld">
                <span>New password again</span>
                <PasswordInput value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
              </label>
            )}
            {needsCurrent && (
              <label className="fld">
                <span>Current password (needed to change your email or password)</span>
                <PasswordInput value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
              </label>
            )}
            {(err || (changed && problem)) && (
              <div role="alert" className="field-err">
                {err ?? problem}
              </div>
            )}
            <div className="dlg-actions">
              <button type="submit" className="btn btn-lg btn-primary" disabled={!ready}>
                {busy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
          {me.memberships.length > 0 && (
            <section className="card acct-card">
              <h2>Your teams</h2>
              <ul className="acct-teams">
                {me.memberships.map((m) => (
                  <li key={m.company.id}>
                    <span dir="auto">{m.company.name}</span>
                    <span className="pill pill-outline">{ROLE_TEXT[m.role]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </>
  )
}
