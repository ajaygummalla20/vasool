import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/app/lib/supabase-server'
import { createHmac, timingSafeEqual } from 'node:crypto'

export async function POST(request: NextRequest) {
  const secret = process.env.YOUPI_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Webhook unavailable' }, { status: 503 })
  const signature = request.headers.get('x-gateway-signature')?.replace(/^sha256=/,'')
  const raw = await request.text()
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature) ||
      !timingSafeEqual(Buffer.from(signature,'hex'), createHmac('sha256',secret).update(raw).digest())) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }
  let event
  try { event = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Invalid event' }, { status: 400 }) }
  const status = String(event?.status || event?.event || '').toUpperCase()
  if (status !== 'RECONCILED') {
    return NextResponse.json({ received: true, status: 'pending' })
  }
  const order = event.order_id || event.orderId || event.orderID || event.receipt
  const reference = event.payment_id || event.paymentId || event.utr || event.bank_reference
  // YouPI orders are denominated in rupees; require the same unit in the signed event.
  const amount = Number(event.amount)
  if (typeof order !== 'string' || !order || typeof reference !== 'string' || !reference || !Number.isFinite(amount) || amount <= 0 || event.currency !== 'INR') {
    return NextResponse.json({ error: 'Order, reference, amount and currency are required' }, { status: 400 })
  }
  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ error: 'Billing service unavailable' }, { status: 503 })
  const { error } = await admin.rpc('reconcile_billing_order', {
    p_order_id: order, p_gateway:'youpi', p_reference:reference, p_received_amount:amount, p_currency:event.currency,
  })
  if (error) {
    const status = ['P0001','P0002','23505'].includes(error.code) ? 409 : 503
    return NextResponse.json({ error: 'Could not reconcile payment' }, { status })
  }
  return NextResponse.json({ received:true, status:'fulfilled' })
}
