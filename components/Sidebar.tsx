'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useRef, useState } from 'react'
import styles from './Sidebar.module.css'

interface SidebarProps {
  userName: string
  userEmail: string
}

interface NavItem {
  label: string
  path: string
  icon: string
  badge?: string
}

const NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { label: 'Inbox', path: '/dashboard/inbox', icon: 'M3 5h18v14H3z M3 5l9 8 9-8' },
  { label: 'Invoices', path: '/dashboard/invoices', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { label: 'Recurring', path: '/dashboard/invoices/recurring', icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' },
  { label: 'Proposals', path: '/dashboard/proposals', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
  { label: 'Clients', path: '/dashboard/clients', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { label: 'Contracts', path: '/dashboard/contracts', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { label: 'Expenses', path: '/dashboard/expenses', icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
  { label: 'TDS & 26AS', path: '/dashboard/tds', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z', badge: 'ITR' },
  { label: 'Cash flow', path: '/dashboard/cashflow', icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6', badge: '90D' },
  { label: 'GST', path: '/dashboard/gst', icon: 'M9 14l2 2 4-4m5-2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { label: 'Reports', path: '/dashboard/reports', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
]

const NAV2 = [
  { label: 'Today', path: '/dashboard/today', icon: 'M3 5h18v16H3z M7 3v5 M17 3v5 M3 11h18 M7 15h4' },
  { label: 'Scheduled', path: '/dashboard/reminders/scheduled', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  { label: 'Reminder history', path: '/dashboard/reminders/log', icon: 'M9 5l7 7-7 7' },
]

const NAV3: NavItem[] = [
  { label: 'Billing', path: '/dashboard/billing', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z', badge: 'Pro' },
  { label: 'Settings', path: '/dashboard/settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
]

const sections = [
  { title: 'Workspace', items: NAV.slice(0, 6) },
  { title: 'Reminders', items: NAV2 },
  { title: 'Finance', items: NAV.slice(6) },
  { title: 'Account', items: NAV3 },
]

export default function Sidebar({ userName, userEmail }: SidebarProps) {
  const path = usePathname()
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const active = [...NAV, ...NAV2, ...NAV3]
    .filter(item => path === item.path || path.startsWith(item.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]?.path

  async function signOut() {
    try {
      const response = await fetch('/api/auth/signout', { method: 'POST' })
      if (!response.ok) throw new Error()
      window.location.assign('/login')
    } catch {
      setError('Could not sign out. Try again.')
    }
  }

  function navigation(mobile: boolean) {
    return <>
      <div className={styles.brand}><Link href="/dashboard">Settlr<span>.</span></Link>
        {mobile && <button aria-label="Close navigation" onClick={() => dialog.current?.close()}>×</button>}
      </div>
      <nav aria-label="Workspace navigation" className={styles.links}>
        {sections.map(section => <section key={section.title}>
          <h2>{section.title}</h2>
          {section.items.map(item => <Link key={item.path} href={item.path} prefetch={false}
            onClick={() => dialog.current?.close()} aria-current={active === item.path ? 'page' : undefined}>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d={item.icon}/></svg>{item.label}
          </Link>)}
        </section>)}
      </nav>
      <footer className={styles.account}><strong>{userName}</strong><span>{userEmail}</span>
        <button onClick={signOut}>Sign out</button>{error && <small role="alert">{error}</small>}
      </footer>
    </>
  }

  return <>
    <a className={styles.skip} href="#workspace-content">Skip to content</a>
    <aside className={styles.rail}>{navigation(false)}</aside>
    <div className={styles.mobileBar}>
      <Link href="/dashboard">Settlr<span>.</span></Link>
      <button aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>☰ &nbsp; Menu</button>
    </div>
    <dialog aria-label="Workspace menu" ref={dialog} className={styles.drawer}
      onClick={event => { if (event.target === dialog.current) dialog.current.close() }}>
      <div className={styles.drawerInner}>{navigation(true)}</div>
    </dialog>
  </>
}

