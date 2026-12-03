'use client'

import { useEffect, useRef, useState } from 'react'
import { followUpText, reasons, whatsappNumber, type FollowUpInvoice } from '@/app/lib/follow-up'
import { createClient } from '@/app/lib/supabase-client'
import styles from './FollowUp.module.css'

type Props = { invoice: FollowUpInvoice; onClose?: () => void }

export default function FollowUp({ invoice, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState<keyof typeof reasons>('payment')
  const [draft, setDraft] = useState(() => followUpText(invoice, 'payment'))
  const [ready, setReady] = useState(false)
  const [feedback, setFeedback] = useState('')
  const number = whatsappNumber(invoice.phone || '')
  useEffect(() => {
    if (onClose && !dialog.current?.open) {
      dialog.current?.showModal()
      setDraft(followUpText(invoice, 'payment', window.location.origin))
    }
    setReady(true)
  }, [onClose, invoice])

  const content = <section className={styles.card}>
    <h2>{onClose ? 'Prepare a follow-up' : 'Sample invoice · ' + invoice.number}</h2>
    {!onClose && <p><strong>{invoice.balance.toLocaleString('en-IN', {style: 'currency', currency: 'INR'})} outstanding</strong> · Due {invoice.dueDate}</p>}
    <label>What do you need from the client?
      <select disabled={!ready} value={reason} onChange={event => {
        const next = event.target.value as keyof typeof reasons
        setReason(next)
        setDraft(followUpText(invoice, next, window.location.origin))
        setFeedback('')
      }}>
        {Object.entries(reasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <label>Message <textarea rows={7} value={draft} onChange={e => {setDraft(e.target.value); setFeedback('')}} /></label>
    <div className={styles.actions}>
      <button disabled={!draft.trim()} onClick={async () => {
        try { await navigator.clipboard.writeText(draft); setFeedback('Message copied.') }
        catch { setFeedback('Select the message and copy it manually.') }
      }}>Copy message</button>
      {onClose && number && draft.trim() && <a href={'https://wa.me/' + number + '?text=' + encodeURIComponent(draft)} target="_blank" rel="noopener noreferrer" onClick={async () => {
        if (!invoice.invoiceId) return
        try {
          const { error } = await createClient().rpc('record_whatsapp_open', {p_invoice:invoice.invoiceId,p_reminder:invoice.reminderId || null})
          if (error) throw error
          setFeedback('WhatsApp link opened. Delivery is unconfirmed.')
        } catch {setFeedback('WhatsApp link opened, but the attempt could not be saved.')}
      }}>Open WhatsApp</a>}
      {onClose && <button onClick={onClose}>Close</button>}
    </div>
    <p role="status">{feedback || (onClose && !number ? 'Add a valid client number to open WhatsApp, or copy the message.' : '')}</p>
  </section>
  return onClose ? <dialog aria-label="Prepare a follow-up" className={styles.dialog} ref={dialog} onCancel={onClose}>{content}</dialog> : content
}
