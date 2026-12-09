import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import ClientDetailPage from './ClientDetailPage'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ClientDetailRoute({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  // ── Auth check ──
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  // ── Profile ──
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single()

  // ── Client ──
  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (clientError || !client) notFound()

  // ── Client's invoices ──
  const { data: metrics, error: metricsError } = await supabase.rpc('client_balances', {p_client_id: id}).single()
  if (metricsError) throw metricsError

  const invoices = await readAllRows(() => supabase
    .from('invoices')
    .select(`
      id, invoice_number, document_kind, credit_applied_at, credited_amount, status, total_amount, amount_due,
      issue_date, due_date, sent_at, paid_at, created_at
    `)
    .eq('client_id', id)
    .eq('user_id', user.id)
    .neq('status', 'cancelled')
  )
  invoices.sort((a,b) => b.created_at.localeCompare(a.created_at))

  // ── Client's reminders ──
  const { data: reminders, error: reminderError } = await supabase
    .from('reminders')
    .select(`
      id, channel, status, sent_at, days_overdue,
      invoices!inner ( invoice_number, client_id )
    `)
    .eq('user_id', user.id)
    .eq('invoices.client_id', id)
    .in('status', ['sent', 'delivered', 'opened'])
    .order('sent_at', { ascending: false })
    .limit(10)

  if (reminderError) throw reminderError

  const userName  = profile?.full_name || user.email?.split('@')[0] || ''
  const userEmail = user.email || ''

  return (
    <ClientDetailPage
      client={client as any}
      metrics={metrics as any}
      invoices={(invoices as any) || []}
      reminders={(reminders as any) || []}
      userName={userName}
      userEmail={userEmail}
      userId={user.id}
    />
  )
}
