import { redirect } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-server'
import { readAllRows } from '@/app/lib/read-all-rows'
import GstPageClient from './GstPage'

export default async function GstRoute() {
  const supabase = await createClient()

  // ── Auth check ──
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/login')

  // ── Profile ──
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, business_name, gst_number, address, phone')
    .eq('id', user.id)
    .single()

  // ── Fetch all Invoices with items & clients for GST calculation ──
  const rawInvoices = await readAllRows(() => supabase
    .from('invoices')
    .select(`
      id, invoice_number, document_kind, original_invoice_id, credit_applied_at, status, total_amount, subtotal, taxable_amount,
      cgst_pct, sgst_pct, igst_pct, cgst_amount, sgst_amount, igst_amount,
      discount_amount, issue_date, due_date, notes, created_at,
      invoice_items ( id, description, quantity, unit_price, gst_rate, hsn_sac ),
      clients ( id, name, company_name, gst_number, state, email, whatsapp, phone )
    `)
    .eq('user_id', user.id)
    .not('status', 'in', '(draft,cancelled)')
    .neq('document_kind', 'proforma')
  )
  rawInvoices.sort((a,b) => b.issue_date.localeCompare(a.issue_date))

  const invoices = (rawInvoices || []).filter(inv =>
    inv.document_kind !== 'credit_note' || Boolean(inv.credit_applied_at && inv.original_invoice_id)
  ).map((inv: any) => {
    const isCredit = inv.document_kind === 'credit_note'
    const sign = isCredit ? -1 : 1
    const cgstAmt = Number(inv.cgst_amount || 0)
    const sgstAmt = Number(inv.sgst_amount || 0)
    const igstAmt = Number(inv.igst_amount || 0)
    const computedTax = cgstAmt + sgstAmt + igstAmt

    const total = Number(inv.total_amount || 0)
    const subtotal = Number((total - computedTax).toFixed(2))

    const cgstPct = Number(inv.cgst_pct || 0)
    const sgstPct = Number(inv.sgst_pct || 0)
    const igstPct = Number(inv.igst_pct || 0)
    const computedRate = (cgstPct + sgstPct) || igstPct

    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      isCredit,
      originalInvoiceId: inv.original_invoice_id,
      status: inv.status,
      total_amount: sign * total,
      subtotal: sign * subtotal,
      tax_rate: computedRate,
      tax_amount: sign * computedTax,
      cgst_amount: sign * cgstAmt,
      sgst_amount: sign * sgstAmt,
      igst_amount: sign * igstAmt,
      discount_amount: Number(inv.discount_amount || 0),
      issue_date: inv.issue_date,
      due_date: inv.due_date,
      created_at: inv.created_at,
      invoice_items: (inv.invoice_items || []).map((it: any) => ({
        id: it.id,
        description: it.description,
        quantity: sign * Number(it.quantity ?? 1),
        unit_price: Number(it.unit_price || 0),
        amount: sign * Number(it.quantity ?? 1) * Number(it.unit_price || 0),
        hsn_sac: it.hsn_sac || null,
      })),
      clients: inv.clients ? {
        id: inv.clients.id,
        name: inv.clients.name,
        company_name: inv.clients.company_name,
        gstin: inv.clients.gst_number,
        state: inv.clients.state,
        email: inv.clients.email,
        whatsapp: inv.clients.whatsapp,
      } : null,
    }
  })

  const userName = profile?.full_name || user.email?.split('@')[0] || ''
  const userEmail = user.email || ''

  return (
    <GstPageClient
      invoices={invoices}
      profile={{
        full_name: profile?.full_name || userName,
        business_name: profile?.business_name || 'Settlr Partner',
        gstin: profile?.gst_number || null,
        address: profile?.address || null,
        phone: profile?.phone || null,
      }}
      userName={userName}
      userEmail={userEmail}
    />
  )
}
