import { NextRequest, NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/app/lib/supabase-server'

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  const orderId = body?.orderId || body?.razorpay_order_id
  if (typeof orderId !== 'string' || !orderId || body?.isTest) {
    return NextResponse.json({ error: 'A valid order is required' }, { status: 400 })
  }
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ error: 'Billing service unavailable' }, { status: 503 })
  const { data: order, error } = await admin.from('billing_orders').select('*')
    .eq('user_id', user.id).eq('order_id', orderId).maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not read billing order' }, { status: 503 })
  if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  if (order.status === 'paid' && order.reconciled_at && order.fulfilled_period_end) return NextResponse.json({ success: true, status: 'paid', planId: order.plan_id, expiresAt: order.fulfilled_period_end })
  if (order.status !== 'created' || !order.gateway) {
    return NextResponse.json({ error: 'This order requires support review' }, { status: 409 })
  }

  if (order.gateway === 'native_upi') {
    const reference = body.utr ?? body.paymentId
    if (typeof reference !== 'string' || !/^\d{12}$/.test(reference)) {
      return NextResponse.json({ error: 'Enter the 12-digit bank reference' }, { status: 400 })
    }
    // Keep the order open until an operator matches the reference to a bank credit.
    const { data: saved, error: saveError } = await admin.from('billing_orders')
      .update({ submitted_reference: reference, updated_at: new Date().toISOString() })
      .eq('id', order.id).eq('status', 'created').select('id').maybeSingle()
    if (saveError || !saved) return NextResponse.json({ error: 'Could not save the reference. Refresh billing to check its status.' }, { status: 409 })
    return NextResponse.json({ status: 'pending', message: 'Reference submitted for reconciliation.' }, { status: 202 })
  }

  // YouPI activates the plan asynchronously from its signed reconciled webhook.
  if (order.gateway === 'youpi') return NextResponse.json({ status: 'pending' }, { status: 202 })

  const secret = process.env.RAZORPAY_KEY_SECRET
  const key = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  if (!secret || !key) return NextResponse.json({ error: 'Payment verification unavailable' }, { status: 503 })

  // Read the order directly from the provider. A browser callback or a later
  // status check can both complete a captured payment after checkout closes.
  try {
    const response = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
      headers: { Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64') },
      cache: 'no-store',
    })
    if (!response.ok) throw new Error('Provider unavailable')
    const { items } = await response.json()
    if (!Array.isArray(items)) throw new Error('Invalid provider response')
    const payment = items.find(item => item.order_id === orderId && item.status === 'captured' && item.captured === true)
    if (!payment) return NextResponse.json({ status: 'pending' }, { status: 202 })
    if (typeof payment.id !== 'string' || !payment.id || payment.amount_refunded !== 0 ||
        payment.amount !== Math.round(Number(order.amount) * 100) || payment.currency !== order.currency) {
      return NextResponse.json({ error: 'Payment does not match this order' }, { status: 409 })
    }
    const { data: expiresAt, error: reconcileError } = await admin.rpc('reconcile_billing_order', {
      p_order_id: orderId, p_gateway: order.gateway, p_reference: payment.id,
      p_received_amount: payment.amount / 100, p_currency: payment.currency,
    })
    if (reconcileError) throw reconcileError
    return NextResponse.json({ success: true, status: 'paid', planId: order.plan_id, expiresAt, amount: order.amount })
  } catch {
    return NextResponse.json({ error: 'Confirmation is unavailable. Retry this order later.' }, { status: 503 })
  }
}
