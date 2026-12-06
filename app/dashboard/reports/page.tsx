import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import ReportsPage from './ReportsPage'

export default async function ReportsRoute() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const [{ data: profile }, invoices, payments, expenses] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).single(),
    readAllRows(() => supabase.from('invoices')
      .select('id, client_id, total_amount, amount_due, issue_date, due_date, document_kind, status, credit_applied_at, clients(name)')
      .eq('user_id', user.id)),
    readAllRows(() => supabase.from('payments').select('id, invoice_id, amount, withheld_amount, paid_at')
      .eq('user_id', user.id)),
    readAllRows(() => supabase.from('expenses').select('id, amount, expense_date').eq('user_id', user.id)),
  ])

  return <ReportsPage invoices={invoices.map(i => ({ ...i, clientName: (Array.isArray(i.clients) ? i.clients[0] : i.clients)?.name || 'Unassigned' }))}
    payments={payments} expenses={expenses} userName={profile?.full_name || user.email?.split('@')[0] || ''} userEmail={user.email || ''} />
}
