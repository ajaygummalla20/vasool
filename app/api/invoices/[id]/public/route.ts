import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { checkRateLimit } from '@/app/lib/rate-limit'
import { logSecurityEvent } from '@/app/lib/security-logger'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
  const rateLimit = checkRateLimit(`public_inv_${ip}`, { windowMs: 60_000, max: 60 })

  if (!rateLimit.allowed) {
    logSecurityEvent({
      type: 'RATE_LIMIT_EXCEEDED',
      ip,
      details: { path: '/api/invoices/[id]/public' }
    })
    return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
  }

  const { id } = await params
  if (!id || typeof id !== 'string' || id.trim() === '') {
    return NextResponse.json({ error: 'Invoice identifier is required' }, { status: 400 })
  }

  const cleanId = id.trim()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !publicKey) {
    return NextResponse.json({ error: 'Invoice service unavailable' }, { status: 503 })
  }
  const supabase = createClient(supabaseUrl, publicKey)
  const token = (request.nextUrl.searchParams.get('token') || cleanId).trim()
  const { data, error } = await supabase.rpc('get_public_invoice_by_token', { p_token: token })
  if (error) return NextResponse.json({ error: 'Could not load invoice' }, { status: 503 })
  if (!data?.invoice) return NextResponse.json({ error: 'Invoice not found or link has expired' }, { status: 404 })
  return NextResponse.json(data)
}
