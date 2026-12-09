'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/app/lib/supabase-client'
import styles from './today.module.css'

export default function CollectionPlan({ id, promise, blocker }: { id: string; promise?: string | null; blocker?: string | null }) {
  const [date, setDate] = useState(promise || '')
  const [note, setNote] = useState(blocker || '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()
  return <form id="collection-plan" className={styles.plan} onSubmit={async e => {
    e.preventDefault()
    setSaving(true)
    try {
      const {error} = await createClient().from('invoices').update({promised_on:date || null, collection_blocker:note.trim() || null})
        .eq('id',id).gt('amount_due',0).not('status','in','(draft,cancelled,paid)').select('id').single()
      if (error) throw error
      setMessage('Collection plan saved.'); router.refresh()
    } catch { setMessage('Could not save this plan. Refresh the invoice and try again.') }
    finally {setSaving(false)}
  }}>
    <h2>Collection plan</h2>
    <label>Promised payment date<input type="date" value={date} onChange={e => {setDate(e.target.value);setMessage('')}}/></label>
    <label>What is holding up payment?<input value={note} maxLength={400} placeholder="e.g. Send the purchase order"
      onChange={e => {setNote(e.target.value);setMessage('')}}/></label>
    <button disabled={saving}>{saving ? 'Saving…' : 'Save plan'}</button>
    {message && <p role="status">{message}</p>}
  </form>
}
