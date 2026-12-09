import { indiaDate, isOverdue } from '../lib/invoice-status'
import { redirect } from 'next/navigation'
import { createClient } from '../lib/supabase-server'
import DashboardClient from './DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()

  // ── Auth check ──
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  // ── Profile ──
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name')
    .eq('id', user.id)
    .single()

  // ── Metrics ──
  const now = new Date()
  const todayStr = indiaDate(now)
  const firstOfMonth = todayStr.slice(0, 7) + '-01T00:00:00+05:30'

  const [
    { data: totals, error: totalsError },
    { data: recentInvoices, error: recentError },
    { count: reminderCount, error: countError },
    { data: recentActivity, error: activityError },
  ] = await Promise.all([

    supabase.rpc('receivable_summary').single<{outstanding: number; overdue: number; collected: number}>(),

    // 2. Recent 8 invoices for display in dashboard list
    supabase
      .from('invoices')
      .select(`
        id, invoice_number, document_kind, credited_amount, total_amount, amount_due,
        status, due_date, issue_date, created_at,
        clients ( name )
      `)
      .eq('user_id', user.id)
      .not('status', 'in', '("cancelled")')
      .order('created_at', { ascending: false })
      .limit(8),

    // 4. Reminders sent this month
    supabase
      .from('reminders')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .in('status', ['sent', 'delivered'])
      .not('sent_at', 'is', null)
      .gte('sent_at', firstOfMonth),

    // 5. Recent activity (last 6 reminders)
    supabase
      .from('reminders')
      .select(`
        id, channel, status, sent_at, days_overdue,
        invoices ( invoice_number, clients ( name ) )
      `)
      .eq('user_id', user.id)
      .in('status', ['sent', 'delivered'])
      .not('sent_at', 'is', null)
      .order('sent_at', { ascending: false })
      .limit(6),
  ])

  if (totalsError || !totals) throw new Error('Could not load collection totals')
  const totalReceivable = Number(totals.outstanding)
  const overdueAmount = Number(totals.overdue)
  const collectedThisMonth = Number(totals.collected)
  if (recentError || countError || activityError) throw new Error('Could not load recent activity')
  const remindersSent = reminderCount ?? 0

  // Enrich recent invoices with dynamic overdue state
  const enrichedRecentInvoices = (recentInvoices || []).map((inv: any) => {
    const isPastDue = isOverdue(inv, todayStr)
    return {
      ...inv,
      status: isPastDue ? 'overdue' : inv.credited_amount > 0 && Number(inv.amount_due) === 0 && inv.status !== 'paid' ? 'settled_with_credit' : inv.status,
    }
  })

  const userName  = profile?.full_name || user.email?.split('@')[0] || 'there'
  const userEmail = user.email || ''

  const dateStr = now.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  })

  return (
    <DashboardClient
      userName={userName}
      userEmail={userEmail}
      dateStr={dateStr}
      metrics={{
        totalReceivable,
        overdueAmount,
        collectedThisMonth,
        remindersSent,
      }}
      invoices={enrichedRecentInvoices}
      recentActivity={recentActivity || []}
    />
  )
}