import Link from 'next/link'
import FollowUp from '@/components/FollowUp'
import styles from './home.module.css'

const workflows = [
  { title: 'Quote the work', text: 'Prepare a proposal, keep the scope alongside your client records, and convert accepted work into an invoice.', link: '/dashboard/proposals', action: 'Open proposals' },
  { title: 'Send a GST invoice', text: 'Add line items, choose tax rates and share a public invoice with your UPI or bank details. Clients can open it without a Settlr account.', link: '/dashboard/invoices/new', action: 'Create an invoice' },
  { title: 'Follow up on the balance', text: 'See which invoices are overdue. Ask for a payment date, check a missing approval, or follow up before the next milestone. Edit the WhatsApp draft before sending.', link: '/dashboard/invoices', action: 'Review invoices' },
]
const tools = [
  ['Free payment reminder', 'Calculate an unpaid balance and draft a WhatsApp or email reminder without signing in.', '/tools'],
  ['Cash flow', 'See outstanding receivables alongside expenses and forecast incoming cash before committing to new work.', '/dashboard/cashflow'],
  ['TDS records', 'Review estimated withholdings, request Form 16A from clients and export a reconciliation sheet for your accountant.', '/dashboard/tds'],
  ['GST reports', 'Review invoice tax totals and export reporting data for your accountant to check before filing.', '/dashboard/gst'],
  ['Contracts', 'Review uploaded contracts for clauses that may affect scope, payment terms or liability using optional AI analysis.', '/dashboard/contracts'],
  ['Expenses', 'Record business costs alongside invoices. Receipt scanning is available when AI processing is configured.', '/dashboard/expenses'],
  ['Recurring invoices', 'Set up templates for retainers and repeat client work so you can reuse billing details.', '/dashboard/invoices/recurring'],
]
export default function Home() {
  return <main className={styles.page}>
    <a className={styles.skip} href="#workflows">Skip to workflows</a>
    <header className={styles.header}><Link className={styles.brand} href="/">Settlr</Link>
      <nav aria-label="Primary"><a href="#workflows">Workflow</a><a href="#tools">Tools</a><a href="#access">Pricing</a><Link href="/login">Sign in</Link></nav>
    </header>
    <section className={styles.hero}>
      <div><p className={styles.kicker}>For Indian studios, freelancers and service businesses</p>
        <h1>From the first proposal to the final payment.</h1>
        <p className={styles.intro}>Send GST invoices, see what clients still owe and follow up before the next milestone. Keep expenses, tax records and cash flow in the same workspace.</p>
        <div className={styles.actions}><Link className={styles.primary} href="/dashboard">Open your workspace →</Link><a href="#workflows">Explore the workflow ↓</a></div>
      </div>
      <aside className={styles.shortcuts}><h2>What are you working on?</h2>
        {workflows.map(item => <Link key={item.link} href={item.link}>{item.action}<span aria-hidden="true">↗</span></Link>)}
        <p>Sign in to work with your own clients and invoices.</p>
      </aside>
    </section>
    <section id="workflows" className={styles.light}><h2>One client, from quote to collection</h2>
      <div className={styles.columns}>{workflows.map(w => <article key={w.title}><h3>{w.title}</h3><p>{w.text}</p><Link href={w.link}>{w.action} →</Link></article>)}</div>
    </section>
    <section id="tools" className={styles.tools}><h2>Know where your money stands</h2>
      <div className={styles.toolGrid}>{tools.map(([name,text,href]) => <article key={href}><h3><Link href={href}>{name} ↗</Link></h3><p>{text}</p></article>)}</div>
    </section>
    <section id="access" className={styles.light}><h2>Early access is free</h2>
      <p>Open a workspace without a card. Create your first client and invoice, or try the follow-up editor below with sample data.</p>
      <Link href="/login">Start your workspace →</Link>
      <details className={styles.demo}><summary>Try a sample payment follow-up</summary>
        <FollowUp invoice={{name:'Maya',number:'DEMO-104',balance:18750.5,dueDate:'15 Nov 2026'}} />
      </details>
      <h3>Common questions</h3>
      <details><summary>Do clients need an account?</summary><p>Share the invoice link with your client. They can open the invoice and view the payment details you supplied.</p></details>
      <details><summary>When is a WhatsApp reminder sent?</summary><p>Settlr prepares the message using the outstanding balance. You review it and choose when to send it in WhatsApp.</p></details>
      <details><summary>What can I give my accountant?</summary><p>Use the GST reporting and TDS screens to review and export records. Check the figures against your books before filing.</p></details>
    </section>
    <footer>{[['Privacy','/privacy'],['Cookies','/cookies'],['Terms','/terms'],['Refunds','/refund-policy'],['Delivery','/shipping-policy'],['Contact','/contact']].map(([label,href]) => <Link key={href} href={href}>{label}</Link>)}</footer>
  </main>
}
