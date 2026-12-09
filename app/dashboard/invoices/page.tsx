import { indiaDate, isOverdue } from '@/app/lib/invoice-status'
import { readAllRows } from '@/app/lib/read-all-rows'
import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import InvoicesListPage from './InvoicesListPage'

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  const user = data?.user
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  const [invoices, summary] = await Promise.all([
    readAllRows(() => supabase.from('invoices').select(`
      id, invoice_number, document_kind, credited_amount, payment_token, status, total_amount, amount_due,
      issue_date, due_date, sent_at, paid_at, created_at,
      clients ( id, name, company_name, whatsapp, phone )
    `).eq('user_id', user.id).neq('status', 'cancelled')),
    supabase.rpc('receivable_summary').single<{ collected: number }>(),
  ])
  if (summary.error || !summary.data) throw new Error('Could not load collection totals')
  invoices.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
  const today = indiaDate()
  const filter = (await searchParams).filter
  return (
    <InvoicesListPage
      userName={profile?.full_name || user.email?.split('@')[0] || ''}
      userEmail={user.email || ''}
      collected={Number(summary.data.collected)}
      initialFilter={filter === 'overdue' ? 'Overdue' : 'All'}
      initialInvoices={(invoices || []).map(invoice => ({ ...invoice, status: isOverdue(invoice, today) ? 'overdue' : invoice.status })) as any}
    />
  )
}
