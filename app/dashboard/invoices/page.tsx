import { indiaDate, isOverdue } from '@/app/lib/invoice-status'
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

  const { data: invoices } = await supabase
    .from('invoices')
    .select(`
      id, invoice_number, payment_token, status, total_amount, amount_due,
      issue_date, due_date, sent_at, paid_at, created_at,
      clients ( id, name, company_name, whatsapp, phone )
    `)
    .eq('user_id', user.id)
    .neq('status', 'cancelled')
    .order('created_at', { ascending: false })

  const today = indiaDate()
  const { data: receipts, error: receiptError } = await supabase.from('payments').select('amount')
    .eq('user_id', user.id).gte('paid_at', today.slice(0,7) + '-01T00:00:00+05:30')
  if (receiptError) throw receiptError
  const filter = (await searchParams).filter
  return (
    <InvoicesListPage
      userName={profile?.full_name || user.email?.split('@')[0] || ''}
      userEmail={user.email || ''}
      collected={(receipts || []).reduce((total, row) => total + Number(row.amount), 0)}
      initialFilter={filter === 'overdue' ? 'Overdue' : 'All'}
      initialInvoices={(invoices || []).map(invoice => ({ ...invoice, status: isOverdue(invoice, today) ? 'overdue' : invoice.status })) as any}
    />
  )
}
