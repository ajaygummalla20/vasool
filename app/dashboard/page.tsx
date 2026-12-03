import { hasOutstandingBalance, indiaDate, isOverdue } from '../lib/invoice-status'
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
    { data: allInvoices },
    { data: recentInvoices },
    { data: paidThisMonth },
    { count: reminderCount },
    { data: recentActivity },
  ] = await Promise.all([

    // 1. All active invoices for accurate total receivables & overdue calculation (unlimited)
    supabase
      .from('invoices')
      .select('amount_due, status, due_date')
      .eq('user_id', user.id)
      .not('status', 'in', '("cancelled")'),

    // 2. Recent 8 invoices for display in dashboard list
    supabase
      .from('invoices')
      .select(`
        id, invoice_number, total_amount, amount_due,
        status, due_date, issue_date, created_at,
        clients ( name )
      `)
      .eq('user_id', user.id)
      .not('status', 'in', '("cancelled")')
      .order('created_at', { ascending: false })
      .limit(8),

    // 3. Paid this month
    supabase
      .from('payments')
      .select('amount')
      .eq('user_id', user.id)
      .gte('paid_at', firstOfMonth),

    // 4. Reminders sent this month
    supabase
      .from('reminders')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('status', 'sent')
      .gte('sent_at', firstOfMonth),

    // 5. Recent activity (last 6 reminders)
    supabase
      .from('reminders')
      .select(`
        id, channel, status, sent_at, days_overdue,
        invoices ( invoice_number, clients ( name ) )
      `)
      .eq('user_id', user.id)
      .eq('status', 'sent')
      .order('sent_at', { ascending: false })
      .limit(6),
  ])

  // ── Accurate System-Wide Financial Metrics ──
  const totalReceivable = (allInvoices || [])
    .filter(hasOutstandingBalance)
    .reduce((sum, i) => sum + Number(i.amount_due || 0), 0)

  // Derive overdue both from explicit status AND past due_date with unpaid balance
  const overdueAmount = (allInvoices || [])
    .filter(i => isOverdue(i, todayStr))
    .reduce((sum, i) => sum + Number(i.amount_due || 0), 0)

  const collectedThisMonth = (paidThisMonth || [])
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const remindersSent = reminderCount ?? 0

  // Enrich recent invoices with dynamic overdue state
  const enrichedRecentInvoices = (recentInvoices || []).map((inv: any) => {
    const isPastDue = isOverdue(inv, todayStr)
    return {
      ...inv,
      status: isPastDue ? 'overdue' : inv.status,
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