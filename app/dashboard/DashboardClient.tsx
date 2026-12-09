import Link from 'next/link'
import Sidebar from '@/components/Sidebar'
import styles from './overview.module.css'

type Related<T> = T | T[] | null
type Client = { name: string }
type Invoice = {
  id: string; invoice_number: string; total_amount: number; amount_due: number
  document_kind: string; status: string; clients: Related<Client>
}
type Activity = {
  id: string; channel: string; sent_at: string
  invoices: Related<{ invoice_number: string; clients: Related<Client> }>
}
type Props = {
  userName: string; userEmail: string; dateStr: string
  metrics: { totalReceivable: number; overdueAmount: number; collectedThisMonth: number; remindersSent: number }
  invoices: Invoice[]; recentActivity: Activity[]
}

const rupees = new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', maximumFractionDigits:2, minimumFractionDigits:0 })
const shortDate = new Intl.DateTimeFormat('en-IN', {day:'numeric', month:'short', timeZone:'Asia/Kolkata'})
const areas = [
  ['Today', 'Resolve blockers and check promises', 'today'],
  ['Proposals', 'Prepare a quote', 'proposals'], ['Contracts', 'Review terms', 'contracts'],
  ['Expenses', 'Record a cost', 'expenses'], ['Recurring invoices', 'Manage retainers', 'invoices/recurring'],
  ['GST', 'Review tax totals', 'gst'], ['Reports', 'See collections by period', 'reports'],
]

function first<T>(value: Related<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

export default function DashboardClient({ userName, userEmail, dateStr, metrics, invoices, recentActivity }: Props) {
  return <div className={styles.shell}>
    <Sidebar userName={userName} userEmail={userEmail}/>
    <main className="ws-main" id="workspace-content" tabIndex={-1}>
      <header className="ws-header"><div><p className={styles.dateline}>{dateStr}</p>
        <h1 className="ws-title">Accounts overview</h1></div>
        <Link className={styles.primary} href="/dashboard/invoices/new">+ &nbsp; Create invoice</Link>
      </header>
      <div className={'ws-body ' + styles.body}>
        <section className={styles.summary} aria-label="Collection totals">
          <div><h2>Outstanding balance</h2><strong>{rupees.format(metrics.totalReceivable)}</strong>
            <Link href="/dashboard/invoices">Open invoice register →</Link></div>
          <div><h2>Overdue balance</h2><strong>{rupees.format(metrics.overdueAmount)}</strong>
            <Link href="/dashboard/invoices?filter=overdue">Review overdue invoices →</Link></div>
          <div><h2>Collected this month</h2><strong>{rupees.format(metrics.collectedThisMonth)}</strong>
            <Link href="/dashboard/reports">View reports →</Link></div>
        </section>
        <div className={styles.columns}>
          <section className={styles.sheet}><header><h2>Recent invoices</h2><Link href="/dashboard/invoices">View all →</Link></header>
            {invoices.length ? <ul>{invoices.map(invoice =>
              <li key={invoice.id}><Link className={styles.entry} href={'/dashboard/invoices/'+invoice.id}>
                <span><b>{first(invoice.clients)?.name || 'Unassigned client'}</b><small>{invoice.invoice_number}{invoice.document_kind === 'credit_note' ? ' · Credit note' : invoice.document_kind === 'proforma' ? ' · Proforma' : ''}</small></span>
                <span><b>{rupees.format(invoice.total_amount)}</b><small data-status={invoice.status}>{invoice.status.replaceAll('_',' ')}</small></span>
              </Link></li>)}</ul> :
              <div className={styles.empty}><h3>Your invoice register is empty</h3><p>Create an invoice to start tracking its balance and due date.</p>
                <Link href="/dashboard/invoices/new">Create your first invoice →</Link></div>}
          </section>
          <section className={styles.sheet}><header><h2>Reminders</h2><Link href="/dashboard/reminders/scheduled">Schedule →</Link></header>
            <div className={styles.activity}><strong>{metrics.remindersSent}</strong> sent this month</div>
            {recentActivity.length ? <ul>{recentActivity.map(item => <li className={styles.log} key={item.id}>
              <b>{first(item.invoices)?.invoice_number || 'Invoice reminder'}</b>
              <small>{item.channel} · {shortDate.format(new Date(item.sent_at))}</small>
            </li>)}</ul> : <p className={styles.note}>Sent reminders will appear here.</p>}
            <Link className={styles.loglink} href="/dashboard/reminders/log">Open reminder history →</Link>
          </section>
        </div>
        <section className={styles.directory}><h2>Studio tools</h2><div>{areas.map(([name, task, route]) =>
          <Link key={route} href={'/dashboard/'+route}><b>{name} <i aria-hidden="true">↗</i></b><small>{task}</small></Link>)}</div></section>
      </div>
    </main></div>
}
