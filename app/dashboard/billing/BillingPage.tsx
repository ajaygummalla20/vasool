'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'

function CheckIcon({ className = 'w-4 h-4 text-emerald-400' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function CrossIcon({ className = 'w-4 h-4 text-zinc-600' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function ZapIcon({ className = 'w-4 h-4 text-emerald-400' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}

function BuildingIcon({ className = 'w-4 h-4 text-blue-400' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01" />
    </svg>
  )
}

function SparklesIcon({ className = 'w-4 h-4 text-emerald-400' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.912 5.885L20 10.8l-4.756 3.692L16.824 21 12 17.5 7.176 21l1.58-6.508L4 10.8l6.088-1.915L12 3z" />
    </svg>
  )
}

function CheckCircleIcon({ className = 'w-4 h-4 text-emerald-400' }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

interface BillingOrder {
  order_id: string
  plan_id: string
  amount: number
  gateway: string | null
  status: string
  submitted_reference: string | null
  reconciled_at: string | null
  fulfilled_period_end: string | null
}

interface Props {
  orders: BillingOrder[]
  ordersUnavailable: boolean
  userName: string
  userEmail: string
}

function BillingOrderRow({ order }: { order: BillingOrder }) {
  const router = useRouter()
  const [reference, setReference] = useState(order.submitted_reference || '')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const open = order.status === 'created'
  const manual = order.gateway === 'native_upi'

  async function checkOrder(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const result = await fetch('/api/billing/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.order_id, utr: manual ? reference : undefined }),
      })
      const data = await result.json()
      if (!result.ok) throw new Error(data.error || 'Could not check this order.')
      setMessage(data.status === 'paid' ? 'Payment confirmed.' :
        manual ? 'Reference saved. We’ll match it to the bank transfer.' : 'Waiting for payment confirmation.')
      router.refresh()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not check this order.')
    } finally {
      setSubmitting(false)
    }
  }

  const status = order.reconciled_at ? 'Payment confirmed' :
    !order.gateway ? 'Historical order · contact support for confirmation' :
    !open ? 'Order closed' : order.submitted_reference ? 'Awaiting bank review' : 'Awaiting payment confirmation'

  return (
    <div className="space-y-2 border-t border-white/10 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="capitalize">{order.plan_id} · ₹{Number(order.amount).toLocaleString('en-IN')}</strong>
        <span className="text-xs text-zinc-300">{status}</span>
      </div>
      <p className="break-all text-xs text-zinc-400">Order {order.order_id}</p>
      {order.fulfilled_period_end && <p className="text-xs text-zinc-300">Paid through {new Date(order.fulfilled_period_end).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
      {open && order.gateway && (
        <form onSubmit={checkOrder} className="flex flex-wrap items-end gap-3">
          {manual && <label className="text-xs text-zinc-300">Already paid? Enter your 12-digit bank reference
            <input required inputMode="numeric" pattern="[0-9]{12}" maxLength={12} value={reference}
              onChange={e => setReference(e.target.value.replace(/[^0-9]/g, ''))}
              className="mt-1 block rounded border border-white/20 bg-zinc-950 px-3 py-2 text-white" />
          </label>}
          <button disabled={submitting} className="rounded border border-white/20 px-3 py-2 text-xs font-semibold disabled:opacity-50">
            {submitting ? 'Checking…' : manual ? 'Submit reference' : 'Check payment status'}
          </button>
        </form>
      )}
      {message && <p role="status" className="text-xs text-zinc-200">{message}</p>}
    </div>
  )
}

export default function BillingPage({ orders, ordersUnavailable, userName, userEmail }: Props) {
  const [activeTab, setActiveTab] = useState<'plans' | 'faq'>('plans')
  return (
    <div className="flex min-h-screen bg-[#090A0B] text-zinc-100 font-sans antialiased">
      <style>{`
        .bp-main {
          flex: 1;
          margin-left: 220px;
          display: flex;
          flex-direction: column;
          min-height: 100vh;
          min-width: 0;
          width: calc(100% - 220px);
        }
        @media (max-width: 1024px) {
          .bp-main {
            margin-left: 0;
            width: 100%;
            padding-top: 56px;
            padding-bottom: 80px;
          }
        }
      `}</style>

      <Sidebar userName={userName} userEmail={userEmail} />

      <main id="workspace-content" tabIndex={-1} className="bp-main ws-main ws-analysis">
        {/* Top Header Bar */}
        <header className="ws-header sticky top-0 z-40 bg-[#090A0B]/80 backdrop-blur-md border-b border-white/[0.08] px-6 lg:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="ws-title text-lg font-semibold tracking-tight text-white">Billing and plans</h1>
            <p className="text-xs text-zinc-400 mt-0.5">Manage your subscription and invoice limits.</p>
          </div>

          <div className="flex items-center gap-1.5 bg-zinc-900/80 p-1 rounded-lg border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab('plans')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                activeTab === 'plans'
                  ? 'bg-zinc-800 text-white shadow-sm border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Plans & Privileges
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                activeTab === 'faq'
                  ? 'bg-zinc-800 text-white shadow-sm border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Statutory FAQ
            </button>
          </div>
        </header>

        <div className="flex-1 p-6 lg:p-8 flex flex-col gap-6 max-w-6xl w-full mx-auto">
          {ordersUnavailable && <p role="status" className="text-sm text-amber-300">Billing history is unavailable. Refresh this page to try again.</p>}
          {orders.length > 0 && (
            <section className="space-y-2 rounded-xl border border-white/10 bg-zinc-900/60 p-5">
              <h2 className="text-base font-semibold text-white">Recent billing orders</h2>
              {orders.map(order => <BillingOrderRow key={order.order_id} order={order} />)}
            </section>
          )}
          {/* Status Overview Card */}
          <section className="bg-zinc-900/60 rounded-xl border border-white/[0.08] p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <SparklesIcon className="w-3.5 h-3.5 text-emerald-400" />
                  Early Adopter · Full Access
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400/90 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Active Beta
                </span>
              </div>

              <div>
                <h2 className="text-base font-semibold text-white tracking-tight">
                  All Pro & Agency capabilities are unlocked for free
                </h2>
                <p className="text-xs text-zinc-400 max-w-xl leading-relaxed mt-1">
                  Enjoy unlimited GST tax invoicing, AI contract risk audits, camera receipt OCR, and direct 0% MDR UPI QR payments without subscription fees or credit card requirements.
                </p>
              </div>
            </div>

            {/* Quota Counters */}
            <div className="bg-zinc-950/60 border border-white/[0.08] rounded-lg p-3.5 min-w-[220px] flex flex-col gap-2">
              <div className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                Monthly Quotas
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">GST Invoices:</span>
                <span className="font-semibold text-emerald-400">Unlimited (∞)</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">Clients Managed:</span>
                <span className="font-semibold text-emerald-400">Unlimited (∞)</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-400">AI Contract Audits:</span>
                <span className="font-semibold text-emerald-400">Full Access</span>
              </div>
            </div>
          </section>

          {activeTab === 'plans' && (
            <>
              {/* Early Access Notice Banner */}
              <div className="bg-gradient-to-r from-emerald-500/[0.08] via-zinc-900/60 to-blue-500/[0.06] border border-emerald-500/20 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-wide">
                      Zero Fees
                    </span>
                    <span className="text-sm font-semibold text-white">Community Early Access Release</span>
                  </div>
                  <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
                    Settlr is built to solve late payments and compliance burdens for Indian independent professionals and MSMEs. All premium tools are 100% free while we onboard early users.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg whitespace-nowrap self-start sm:self-auto">
                  <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
                  Active at ₹0
                </div>
              </div>

              {/* Plans Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Free Starter */}
                <div className="bg-zinc-900/40 rounded-xl border border-white/[0.08] p-6 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Individual</div>
                      <h3 className="text-base font-semibold text-white mt-1">Starter</h3>
                      <p className="text-xs text-zinc-400 mt-1">For freelancers issuing occasional statutory bills.</p>
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-bold text-white tracking-tight">₹0</span>
                      <span className="text-xs text-zinc-400">/ forever</span>
                    </div>

                    <div className="h-px bg-white/[0.06] my-2" />

                    <ul className="space-y-2.5 text-xs text-zinc-300">
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>GST Tax Invoicing & Credit Notes</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Direct 0% MDR UPI QR Bank Settlement</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Invoice due dates and follow-up drafts</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>WhatsApp & PDF Invoice Sharing</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/[0.06]">
                    <span className="w-full block text-center py-2 px-3 rounded-lg text-xs font-medium bg-zinc-800/80 text-zinc-300 border border-white/[0.08]">
                      Included in Platform
                    </span>
                  </div>
                </div>

                {/* Pro Growth (Featured) */}
                <div className="bg-zinc-900/80 rounded-xl border border-emerald-500/30 p-6 flex flex-col justify-between relative shadow-lg shadow-black/40">
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                    <span className="bg-emerald-500 text-black text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      Free During Beta
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Professional</div>
                      <h3 className="text-base font-semibold text-white mt-1 flex items-center gap-1.5">
                        <ZapIcon className="w-4 h-4 text-emerald-400" />
                        Pro Growth
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1">Full financial and statutory system for contractors & MSMEs.</p>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-white tracking-tight">₹0</span>
                      <span className="text-xs text-zinc-400 line-through">₹499/mo</span>
                      <span className="text-[11px] text-emerald-400 font-medium">Free Access</span>
                    </div>

                    <div className="h-px bg-white/[0.06] my-2" />

                    <ul className="space-y-2.5 text-xs text-zinc-200">
                      <li className="flex items-start gap-2 font-medium text-white">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Unlimited GST Invoices & Client Records</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>AI Contract Risk Redlines & Clause Audits</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>AI Mobile Receipt OCR Scanner</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>MSMED Act Section 16 Notice Generator</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>One-Click GSTR-1 JSON & CA Audit Export</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/[0.06]">
                    <button
                      type="button"
                      disabled
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 cursor-default"
                    >
                      <CheckIcon className="w-3.5 h-3.5 text-emerald-400" />
                      Unlocked & Active
                    </button>
                  </div>
                </div>

                {/* Agency Plan */}
                <div className="bg-zinc-900/40 rounded-xl border border-white/[0.08] p-6 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-blue-400">Enterprise</div>
                      <h3 className="text-base font-semibold text-white mt-1 flex items-center gap-1.5">
                        <BuildingIcon className="w-4 h-4 text-blue-400" />
                        Agency & Practice
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1">Multi-client agencies, accounting firms, and CA practices.</p>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-white tracking-tight">₹0</span>
                      <span className="text-xs text-zinc-400 line-through">₹1,499/mo</span>
                      <span className="text-[11px] text-blue-400 font-medium">Free Access</span>
                    </div>

                    <div className="h-px bg-white/[0.06] my-2" />

                    <ul className="space-y-2.5 text-xs text-zinc-300">
                      <li className="flex items-start gap-2 font-medium text-white">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Everything in Pro Included</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Multi-GSTIN & Multi-Branch Support</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Section 44ADA Presumptive Tax Planner</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Predictive Cashflow & DSO Radar</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/[0.06]">
                    <button
                      type="button"
                      disabled
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-zinc-800/80 text-zinc-300 border border-white/[0.08] cursor-default"
                    >
                      <CheckIcon className="w-3.5 h-3.5 text-blue-400" />
                      Unlocked & Active
                    </button>
                  </div>
                </div>
              </div>

              {/* Feature Matrix Table */}
              <div className="bg-zinc-900/60 rounded-xl border border-white/[0.08] overflow-hidden">
                <div className="p-5 border-b border-white/[0.08]">
                  <h3 className="text-sm font-semibold text-white">Feature Specifications</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Comprehensive capabilities comparison across tiers</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-zinc-950/40 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                        <th className="py-3 px-5">Capability</th>
                        <th className="py-3 px-4 w-36">Starter</th>
                        <th className="py-3 px-4 w-40 text-emerald-400">Pro Growth</th>
                        <th className="py-3 px-4 w-40 text-blue-400">Agency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04] text-zinc-300">
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">Monthly GST Invoices</td>
                        <td className="py-3 px-4 text-zinc-400">5 / month</td>
                        <td className="py-3 px-4 font-semibold text-emerald-400">Unlimited (∞)</td>
                        <td className="py-3 px-4 font-semibold text-blue-400">Unlimited (∞)</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">Client Management</td>
                        <td className="py-3 px-4 text-zinc-400">5 Clients</td>
                        <td className="py-3 px-4 font-semibold text-emerald-400">Unlimited (∞)</td>
                        <td className="py-3 px-4 font-semibold text-blue-400">Unlimited (∞)</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">Direct NPCI UPI QR (0% MDR)</td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-emerald-400" /></td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-emerald-400" /></td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-blue-400" /></td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">Invoice follow-up workspace</td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-emerald-400" /></td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-emerald-400" /></td>
                        <td className="py-3 px-4"><CheckIcon className="w-4 h-4 text-blue-400" /></td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">AI Contract Risk Audits & Redlines</td>
                        <td className="py-3 px-4"><CrossIcon className="w-4 h-4 text-zinc-600" /></td>
                        <td className="py-3 px-4 text-emerald-400 font-medium">Included</td>
                        <td className="py-3 px-4 text-blue-400 font-medium">Included</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">AI Camera Receipt OCR Scanner</td>
                        <td className="py-3 px-4"><CrossIcon className="w-4 h-4 text-zinc-600" /></td>
                        <td className="py-3 px-4 text-emerald-400 font-medium">Included</td>
                        <td className="py-3 px-4 text-blue-400 font-medium">Included</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-medium text-white">GSTR-1 JSON & CA Audit Export</td>
                        <td className="py-3 px-4 text-zinc-500">Basic</td>
                        <td className="py-3 px-4 text-emerald-400 font-medium">Full JSON & CSV</td>
                        <td className="py-3 px-4 text-blue-400 font-medium">Full JSON & CSV</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {activeTab === 'faq' && (
            <div className="bg-zinc-900/60 rounded-xl border border-white/[0.08] p-6 lg:p-8 space-y-6">
              <div>
                <h3 className="text-base font-semibold text-white">Statutory & Licensing FAQ</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Details regarding compliance, UPI settlements, and public beta terms</p>
              </div>

              <div className="space-y-4 divide-y divide-white/[0.06]">
                <div className="pt-4 first:pt-0">
                  <h4 className="text-xs font-semibold text-emerald-400">Is Settlr really 100% free right now?</h4>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Yes. During our public early access phase, every registered account receives complete access to all Pro and Agency tier tools with zero charges, subscription commitments, or credit card requirements.
                  </p>
                </div>

                <div className="pt-4">
                  <h4 className="text-xs font-semibold text-emerald-400">Why is Settlr offered at zero cost?</h4>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Our initial priority is helping Indian freelancers and MSMEs resolve delayed payment challenges and prepare GST reporting data. We are building in public alongside our early users.
                  </p>
                </div>

                <div className="pt-4">
                  <h4 className="text-xs font-semibold text-emerald-400">Are gateway commissions deducted from invoice payments?</h4>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    No. Settlr generates direct NPCI-compliant UPI QR codes linked to your registered UPI ID. When clients scan and pay using PhonePe, Google Pay, Paytm, or BHIM, 100% of the funds route directly into your bank account with ₹0 platform commission.
                  </p>
                </div>

                <div className="pt-4">
                  <h4 className="text-xs font-semibold text-emerald-400">What happens when paid subscriptions launch in the future?</h4>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Early beta community members will retain lifetime grandfathered benefits and receive advance notification prior to any commercial tier introductions.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

    </div>
  )
}
