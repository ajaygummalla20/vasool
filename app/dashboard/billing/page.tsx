import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import BillingPage from './BillingPage'

export default async function BillingRoute() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  const [profileResult, ordersResult] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase.from('billing_orders')
      .select('order_id, plan_id, amount, gateway, status, submitted_reference, reconciled_at, fulfilled_period_end')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
  ])

  return (
    <BillingPage
      orders={ordersResult.data || []}
      ordersUnavailable={Boolean(ordersResult.error)}
      userName={profileResult.data?.full_name || user.email?.split('@')[0] || ''}
      userEmail={user.email || ''}
    />
  )
}
