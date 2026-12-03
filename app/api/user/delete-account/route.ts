import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/app/lib/supabase-server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { logSecurityEvent } from '@/app/lib/security-logger'

/**
 * DPDP Act 2023 — Section 12: Right to Correction and Erasure of Personal Data
 * Purges all personal records, invoices, clients, and profile data for the Data Principal.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      logSecurityEvent({ type: 'AUTH_UNAUTHORIZED', details: { path: '/api/user/delete-account' } })
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const { confirmation } = body

    if (confirmation !== 'DELETE') {
      return NextResponse.json(
        { error: 'Confirmation mismatch. You must send confirmation "DELETE" to erase account.' },
        { status: 400 }
      )
    }

    logSecurityEvent({
      type: 'DPDP_DATA_ERASURE_REQUEST',
      userId: user.id,
      details: {}
    })

    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!key || !url) {
      return NextResponse.json({ error: 'Account deletion is unavailable. Contact support.' }, { status: 503 })
    }
    // The schema cascades from auth.users to profiles and all associated business records.
    const admin = createAdminClient(url, key, { auth: { persistSession: false } })
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) return NextResponse.json({ error: 'Account deletion failed. Please retry.' }, { status: 503 })
    await supabase.auth.signOut({ scope: 'local' })

    logSecurityEvent({
      type: 'DPDP_DATA_ERASURE_COMPLETE',
      userId: user.id,
      details: {}
    })

    return NextResponse.json({
      success: true,
      message: 'Account and all associated personal data successfully erased in accordance with Section 12 of the DPDP Act, 2023.',
    })
  } catch (err: any) {
    console.error('[DPDP Delete Account Error]', err)
    return NextResponse.json({ error: 'Failed to erase account. Please contact grievance@usesettlr.in' }, { status: 500 })
  }
}
