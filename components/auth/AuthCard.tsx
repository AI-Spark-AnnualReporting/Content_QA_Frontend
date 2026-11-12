'use client'
import type { ReactNode } from 'react'
import { Logo } from '@/components/ui/primitives'

/** The frame of the sign-in and choose-password pages. */
export function AuthCard({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <main className="auth">
      <div className="auth-brand">
        <Logo />
        <span className="hdr-sep" />
        <span className="hdr-name">Content QA</span>
      </div>
      <div className="card auth-card">
        <h1>{title}</h1>
        {lead && <p className="auth-lead">{lead}</p>}
        {children}
      </div>
    </main>
  )
}
