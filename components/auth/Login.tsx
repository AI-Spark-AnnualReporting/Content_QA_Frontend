'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ApiError, signIn } from '@/lib/api'
import { useAuth } from '@/contexts/AuthContext'
import { href } from '@/lib/routes'
import { AuthCard } from './AuthCard'
import { PasswordInput } from './PasswordInput'

/** /login : email and password. Accounts are made by invitation, so there is no sign-up here. */
export function Login() {
  const { me, setMe } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (me) router.replace(href({ name: 'companies' }))
  }, [me, router])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      setMe(await signIn(email.trim(), password))
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : String(x))
      setBusy(false)
    }
  }

  if (me === undefined || me) return null
  return (
    <AuthCard title="Sign in" lead="Use the email your invitation was sent to.">
      <form className="dlg-form" onSubmit={(e) => void submit(e)}>
        <label className="fld">
          <span>Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus required />
        </label>
        <label className="fld">
          <span>Password</span>
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {err && (
          <div role="alert" className="field-err">
            {err}
          </div>
        )}
        <button type="submit" className="btn btn-lg btn-primary" disabled={busy || !email.trim() || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-foot">No account, or forgot your password? Ask your project manager.</p>
    </AuthCard>
  )
}
