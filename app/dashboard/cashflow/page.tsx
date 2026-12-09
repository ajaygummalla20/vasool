import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import { indiaDate } from '@/app/lib/invoice-status'
import CashflowPage from './CashflowPage'

export default async function CashflowRoute() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const today = indiaDate()
  const start = new Date(today)
  start.setUTCDate(start.getUTCDate() - 89)
  const [{ data: profile }, invoices, recurring, expenses] = await Promise.all([
    supabase.from('profiles').select('full_name, business_name').eq('id', user.id).single(),
    readAllRows(() => supabase.from('invoices').select('id, status, document_kind, total_amount, amount_due, issue_date, due_date')
      .eq('user_id', user.id).eq('document_kind', 'tax_invoice').not('status', 'in', '(draft,cancelled)')),
    readAllRows(() => supabase.from('recurring_templates').select('id, amount, frequency')
      .eq('user_id', user.id).eq('is_active', true)),
    readAllRows(() => supabase.from('expenses').select('id, amount').eq('user_id', user.id)
      .gte('expense_date', start.toISOString().slice(0, 10)).lte('expense_date', today)),
  ])
  return <CashflowPage invoices={invoices} recurring={recurring} expenses={expenses} today={today}
    userName={profile?.business_name || profile?.full_name || user.email?.split('@')[0] || ''} userEmail={user.email || ''} />
}
