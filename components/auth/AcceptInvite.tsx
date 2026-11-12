'use client'
import { useState } from 'react'
import { acceptInvite, ApiError } from '@/lib/api'
import { PARAMS } from '@/lib/mockMode'
import { AuthCard } from './AuthCard'
import { PasswordInput } from './PasswordInput'

/** /accept-invite?token=…&type=invite|recovery : choose a password with an invite or reset link. */
export function AcceptInvite() {
  const token = PARAMS.get('token') ?? ''
  const reset = PARAMS.get('type') === 'recovery'
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== again) {
      setErr('The two passwords are not the same')
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await acceptInvite({ token, type: reset ? 'recovery' : 'invite', password, name: name.trim() })
      // a full load: the link's token must not stay in the address of the app's pages
      window.location.replace('/')
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
      setBusy(false)
    }
  }

  if (!token)
    return (
      <AuthCard title="This link is not complete" lead="Open the whole link from your invitation, or ask for a new one.">
        <a className="btn btn-lg" href="/login">
          Go to sign in
        </a>
      </AuthCard>
    )
  return (
    <AuthCard
      title={reset ? 'Choose a new password' : 'Welcome to Content QA'}
      lead={reset ? 'Your old password stops working once you save.' : 'You were invited to a company’s team. Choose a password to finish.'}
    >
      <form className="dlg-form" onSubmit={(e) => void submit(e)}>
        {!reset && (
          <label className="fld">
            <span>Your name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={160} autoFocus required />
          </label>
        )}
        <label className="fld">
          <span>Password (at least 8 characters)</span>
          <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        <label className="fld">
          <span>Password again</span>
          <PasswordInput autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} minLength={8} required />
        </label>
        {err && (
          <div role="alert" className="field-err">
            {err}
          </div>
        )}
        <button type="submit" className="btn btn-lg btn-primary" disabled={busy || password.length < 8 || !again || (!reset && !name.trim())}>
          {busy ? 'Saving…' : reset ? 'Save password and sign in' : 'Join and sign in'}
        </button>
      </form>
      <p className="auth-foot">
        Already have a password? <a href="/login">Sign in</a>
      </p>
    </AuthCard>
  )
}
