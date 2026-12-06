import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import TDSPage from './TDSPage'

export default async function TDSRoute() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, pan_number, gst_number')
    .eq('id', user.id)
    .single()

  const [invoices, payments] = await Promise.all([
    readAllRows(() => supabase.from('invoices').select(`
      id, invoice_number, status, applied_credit:credited_amount, total_amount, amount_due, issue_date, paid_at,
      clients ( id, name, company_name, pan_number:pan, email, phone, whatsapp )
    `).eq('user_id', user.id).eq('document_kind', 'tax_invoice').not('status', 'in', '(draft,cancelled)')),
    readAllRows(() => supabase.from('payments').select(
      'id, invoice_id, amount, withheld_amount, withheld_section, method, paid_at, created_at'
    ).eq('user_id', user.id)),
  ])
  invoices.sort((a,b) => b.issue_date.localeCompare(a.issue_date))

  const userName = profile?.business_name || profile?.full_name || user.email?.split('@')[0] || ''

  return (
    <TDSPage
      invoices={(invoices as any) || []}
      payments={(payments as any) || []}
      profile={profile || {}}
      userName={userName}
      userEmail={user.email || ''}
      userId={user.id}
    />
  )
}
