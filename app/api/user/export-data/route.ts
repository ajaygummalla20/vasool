import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase-server'
import { checkRateLimit } from '@/app/lib/rate-limit'
import { logSecurityEvent } from '@/app/lib/security-logger'

/**
 * DPDP Act 2023 — Section 11: Right to Access Information About Personal Data
 * Generates an export of all personal and financial data stored for the Data Principal.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      logSecurityEvent({ type: 'AUTH_UNAUTHORIZED', details: { path: '/api/user/export-data' } })
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 })
    }

    // Rate limit: max 5 data exports per hour per user
    const rateLimit = checkRateLimit(`export_data_${user.id}`, { windowMs: 3600_000, max: 5 })
    if (!rateLimit.allowed) {
      logSecurityEvent({
        type: 'RATE_LIMIT_EXCEEDED',
        userId: user.id,
        details: { path: '/api/user/export-data' }
      })
      return NextResponse.json(
        { error: 'Export limit reached. You can request a data export up to 5 times per hour.' },
        { status: 429 }
      )
    }

    const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (error) throw error
    const tables = ['clients', 'invoices', 'invoice_items', 'expenses', 'payments', 'reminders',
      'proposals', 'contracts', 'recurring_templates', 'subscriptions', 'billing_orders']
    const entries = await Promise.all(tables.map(async table => {
      const rows: Record<string, any>[] = []
      let lastId: string | undefined
      while (true) {
        // Invoice items belong to a user through their parent invoice.
        const query = table === 'invoice_items'
          ? supabase.from(table).select('*, invoices!inner(user_id)').eq('invoices.user_id', user.id)
          : supabase.from(table).select('*').eq('user_id', user.id)
        if (lastId) query.gt('id', lastId)
        const { data, error } = await query.order('id').limit(500)
        if (error) throw error
        if (!data?.length) break
        rows.push(...data)
        lastId = data[data.length - 1].id
      }
      return [table, rows] as const
    }))
    const records = Object.fromEntries(entries)
    const itemsByInvoice = new Map<string, Record<string, any>[]>()
    for (const { invoices: parent, ...item } of records.invoice_items) {
      const items = itemsByInvoice.get(item.invoice_id) ?? []
      items.push(item)
      itemsByInvoice.set(item.invoice_id, items)
    }
    for (const invoice of records.invoices) invoice.invoice_items = itemsByInvoice.get(invoice.id) ?? []
    const counts = Object.fromEntries(entries.map(([name, rows]) => [name, rows.length]))
    delete records.invoice_items
    const exportPayload = {
      export_metadata: { platform: 'Settlr', data_principal_id: user.id,
        data_principal_email: user.email, exported_at: new Date().toISOString(), record_counts: counts },
      profile: profile ?? {},
      ...records,
    }

    logSecurityEvent({
      type: 'DPDP_DATA_EXPORT',
      userId: user.id,
      details: { recordCounts: exportPayload.export_metadata.record_counts }
    })

    const filename = `settlr-data-export-${new Date().toISOString().split('T')[0]}.json`

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    })
  } catch (err: any) {
    console.error('[DPDP Export Error]', err)
    return NextResponse.json({ error: 'Failed to generate data export. Please try again.' }, { status: 500 })
  }
}
