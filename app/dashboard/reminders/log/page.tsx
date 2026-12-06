import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import { cashAfterFollowUp } from '@/app/lib/collection-report'
import RemindersLogPageClient from './RemindersLogPage'

export default async function RemindersLogRoute() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const [{ data: profile }, reminders, receipts] = await Promise.all([
    supabase.from('profiles').select('full_name, business_name').eq('id', user.id).single(),
    readAllRows(() => supabase.from('reminders').select(`
      id, invoice_id, channel, status, scheduled_at, sent_at, days_overdue, used_contract_context, created_at, last_opened_at, open_count,
      invoices (id, invoice_number, document_kind, total_amount, amount_due, due_date, status, clients (id, name, company_name, whatsapp, phone))
    `).eq('user_id', user.id)),
    readAllRows(() => supabase.from('payments').select('id, invoice_id, amount, paid_at')
      .eq('user_id', user.id)),
  ])
  reminders.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
  return <RemindersLogPageClient reminders={reminders as any} collectedAfterFollowUp={cashAfterFollowUp(reminders, receipts)}
    userName={profile?.full_name || user.email?.split('@')[0] || ''} userEmail={user.email || ''} />
}
