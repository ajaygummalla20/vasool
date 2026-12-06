import Link from 'next/link'
import { redirect } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { createClient } from '@/app/lib/supabase-server'
import { indiaDate } from '@/app/lib/invoice-status'
import styles from './today.module.css'

export default async function TodayPage() {
  const db = await createClient()
  const {data:{user}} = await db.auth.getUser()
  if (!user) redirect('/login')
  const today = indiaDate()
  const {data,error} = await db.from('invoices').select('id,invoice_number,amount_due,due_date,promised_on,collection_blocker,status,clients(name)')
    .eq('user_id',user.id).eq('document_kind','tax_invoice').gt('amount_due',0).not('status','in','(draft,paid,cancelled)')
    .or(`collection_blocker.not.is.null,promised_on.not.is.null,due_date.lte.${today},status.eq.overdue`).order('due_date')
  if (error) throw new Error('Could not load collections')
  const rows = data || []
  const groups = [
    { title:'Resolve a blocker', rows:rows.filter(i => i.collection_blocker) },
    { title:'Follow up today', rows:rows.filter(i => !i.collection_blocker && (!i.promised_on || i.promised_on <= today)) },
    { title:'Upcoming promises', rows:rows.filter(i => !i.collection_blocker && i.promised_on && i.promised_on > today)
      .sort((a,b) => a.promised_on.localeCompare(b.promised_on)) },
  ]
  return <div className={styles.shell}><Sidebar userName={user.user_metadata?.full_name || user.email?.split('@')[0] || 'Workspace'} userEmail={user.email || ''}/>
    <main id="workspace-content" tabIndex={-1} className="ws-main"><header className="ws-header"><div>
      <h1 className="ws-title">Today</h1><p>Collections for {new Date(today+'T12:00:00+05:30').toLocaleDateString('en-IN',{day:'numeric',month:'long',timeZone:'Asia/Kolkata'})}</p>
    </div><Link href="/dashboard/invoices">Invoice register →</Link></header>
    <div className={'ws-body '+styles.queue}>
      {!rows.length && <section><h2>You’re up to date</h2><p>Due invoices, blockers and payment promises will appear here.</p></section>}
      {groups.filter(g => g.rows.length).map(group => <section key={group.title}><h2>{group.title} <small>{group.rows.length}</small></h2>
        <ul>{group.rows.map(i => {
          const client = Array.isArray(i.clients) ? i.clients[0] : i.clients as {name:string} | null
          return <li key={i.id}><div><Link href={'/dashboard/invoices/'+i.id}>{client?.name || 'Client'} · {i.invoice_number}</Link>
            {i.collection_blocker && <p>{i.collection_blocker}</p>}
            <p>{i.promised_on ? 'Promised '+i.promised_on : 'Due '+i.due_date}</p></div>
            <div><b>{Number(i.amount_due).toLocaleString('en-IN',{style:'currency',currency:'INR'})}</b>
              {i.collection_blocker || (i.promised_on && i.promised_on > today)
                ? <Link href={'/dashboard/invoices/'+i.id+'#collection-plan'}>{i.collection_blocker ? 'Resolve blocker' : 'Edit promise'}</Link>
                : <Link href={'/dashboard/invoices/'+i.id+'?followup=1'}>Prepare follow-up</Link>}</div></li>
        })}</ul></section>)}
    </div></main></div>
}
