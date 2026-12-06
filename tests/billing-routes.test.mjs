// Run with node --test tests/billing-routes.test.mjs (Node 22.15 or later).
// Execute the actual route handlers with local doubles at their I/O boundaries.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { registerHooks } from 'node:module'
import { after, beforeEach, test } from 'node:test'

const modules = {
  'next/server': 'export const NextRequest = Request, NextResponse = Response',
  '@/app/lib/supabase-server': 'export const createClient = () => globalThis.billingFixture.client, createAdminClient = () => globalThis.billingFixture.admin',
  '@/app/lib/security-logger': 'export function logSecurityEvent() {}',
}
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (Object.hasOwn(modules, specifier)) {
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(modules[specifier]) }
    }
    return next(specifier, context)
  },
})
const { POST: createOrder } = await import('../app/api/billing/create-order/route.ts')
const { POST: checkPayment } = await import('../app/api/billing/verify-payment/route.ts')
const { POST: youpiEvent } = await import('../app/api/billing/youpi-webhook/route.ts')
hooks.deregister()

const account = { id: 'billing-user', email: 'billing@example.test' }
let orders, reconciliations
const settings = ['MERCHANT_UPI_ID','NEXT_PUBLIC_MERCHANT_UPI_ID','RAZORPAY_KEY_SECRET','RAZORPAY_KEY_ID','NEXT_PUBLIC_RAZORPAY_KEY_ID','YOUPI_WEBHOOK_SECRET','YOUPI_API_URL','YOUPI_MERCHANT_ID']
const original = Object.fromEntries(settings.map(key => [key, process.env[key]]))
const fetchOriginal = globalThis.fetch
beforeEach(() => {
  for (const key of settings) delete process.env[key]
  process.env.MERCHANT_UPI_ID = 'fixture@example'
  orders = []
  reconciliations = []
  globalThis.fetch = async () => { throw new Error('Unexpected provider request') }
  globalThis.billingFixture = {
    client: { auth: { getUser: async () => ({ data: { user: account } }) } },
    admin: {
      from(table) {
        assert.equal(table, 'billing_orders')
        let changes
        const matches = []
        return {
          insert(values) { orders.push({ ...values, id: orders.length + 1 }); return { error: null } },
          select() { return this },
          eq(key, value) { matches.push(row => row[key] === value); return this },
          update(values) { changes = values; return this },
          maybeSingle() {
            const row = orders.find(item => matches.every(match => match(item)))
            if (row && changes) Object.assign(row, changes)
            return { data: row || null }
          },
        }
      },
      rpc(name, args) {
        assert.equal(name, 'reconcile_billing_order')
        const order = orders.find(item => item.order_id === args.p_order_id)
        assert.ok(order)
        assert.equal(args.p_gateway, order.gateway)
        assert.equal(args.p_received_amount, order.amount)
        assert.equal(args.p_currency, order.currency)
        reconciliations.push(args)
        Object.assign(order, { status: 'paid', reconciled_at: '2026-11-01', fulfilled_period_end: '2026-12-01' })
        return { data: order.fulfilled_period_end }
      },
    },
  }
})
after(() => {
  globalThis.fetch = fetchOriginal
  delete globalThis.billingFixture
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

function post(body, headers = {}) {
  const url = new URL('https://fixture.test/api/billing')
  return Object.assign(new Request(url, { method:'POST', body: JSON.stringify(body), headers }), { nextUrl: url })
}
async function newOrder(gateway) {
  const response = await createOrder(post({ planId:'pro', cycle:'monthly' }))
  assert.equal(response.status, 200)
  const order = await response.json()
  assert.equal(order.gateway, gateway)
  assert.equal(order.amountInRupees, 499)
  assert.equal(order.amount, 49900)
  return order.orderId
}

test('manual UPI references survive retries and wait for review', async () => {
  const orderId = await newOrder('native_upi')
  const request = () => post({ orderId, utr: '012345678901' })
  for (let i = 0; i < 2; i++) {
    const result = await checkPayment(request())
    assert.equal(result.status, 202)
    assert.equal((await result.json()).status, 'pending')
  }
  assert.equal(orders.length, 1)
  assert.equal(orders[0].status, 'created')
  assert.equal(orders[0].submitted_reference, '012345678901')
  assert.equal(reconciliations.length, 0)
  Object.assign(orders[0], { status: 'paid', reconciled_at:'2026-11-01', fulfilled_period_end:'2026-12-01' })
  assert.equal((await (await checkPayment(request())).json()).status, 'paid')
})

test('YouPI only fulfills the signed reconciled event and reports the result on refresh', async () => {
  Object.assign(process.env, { YOUPI_API_URL:'https://gateway.test', YOUPI_MERCHANT_ID:'fixture', YOUPI_WEBHOOK_SECRET:'fixture-secret' })
  let charges = 0
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://gateway.test/api/v1/payments')
    assert.equal(options.method, 'POST')
    assert.equal(JSON.parse(options.body).amount, 499)
    charges++
    return Response.json({ orderId: 'provider-order' })
  }
  const orderId = await newOrder('youpi')
  assert.equal((await checkPayment(post({ orderId }))).status, 202)
  async function send(status) {
    const body = { status, order_id:orderId, payment_id:'youpi-reference', amount:499, currency:'INR' }
    const signature = createHmac('sha256', process.env.YOUPI_WEBHOOK_SECRET).update(JSON.stringify(body)).digest('hex')
    return youpiEvent(post(body, { 'x-gateway-signature': signature }))
  }
  assert.equal((await (await send('OBSERVED_SUCCESS')).json()).status, 'pending')
  assert.equal(reconciliations.length, 0)
  assert.equal((await (await send('RECONCILED')).json()).status, 'fulfilled')
  assert.equal((await (await checkPayment(post({ orderId }))).json()).status, 'paid')
  assert.equal(reconciliations.length, 1)
  assert.equal(charges, 1)
})

test('Razorpay recovers a later capture from the original order and subsequent retries are reads', async () => {
  Object.assign(process.env, { RAZORPAY_KEY_ID:'key', RAZORPAY_KEY_SECRET:'secret' })
  let captured = false
  let creations = 0
  let checks = 0
  globalThis.fetch = async (url, options) => {
    if (options.method === 'POST') {
      assert.equal(url, 'https://api.razorpay.com/v1/orders')
      assert.equal(JSON.parse(options.body).amount, 49900)
      creations++
      return Response.json({ id:'razorpay-order' })
    }
    assert.equal(url, 'https://api.razorpay.com/v1/orders/razorpay-order/payments')
    checks++
    return Response.json({ items: [{
      id: 'razorpay-receipt', order_id:'razorpay-order', status:captured ? 'captured' : 'authorized',
      captured, amount:49900, amount_refunded:0, currency:'INR',
    }] })
  }
  const orderId = await newOrder('razorpay')
  assert.equal((await checkPayment(post({ orderId }))).status, 202)
  assert.equal(reconciliations.length, 0)
  captured = true
  for (let i = 0; i < 2; i++) {
    assert.equal((await (await checkPayment(post({ orderId }))).json()).status, 'paid')
  }
  assert.equal(reconciliations.length, 1)
  assert.equal(reconciliations[0].p_reference, 'razorpay-receipt')
  assert.equal(creations, 1)
  assert.equal(checks, 2)
})
