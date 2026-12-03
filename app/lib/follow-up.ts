export type FollowUpInvoice = {
  invoiceId?: string
  reminderId?: string
  name: string
  number: string
  balance: number
  dueDate: string
  phone?: string | null
  token?: string | null
}

export const reasons = {
  payment: 'Confirm the payment date',
  approval: 'Find the approval blocker',
  milestone: 'Check before the next milestone',
}

export function whatsappNumber(input = '') {
  if (!/^[+\d\s().-]+$/.test(input)) return ''
  let digits = input.replace(/\D/g, '')
  const international = input.trim().startsWith('+') || digits.startsWith('00')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (!international) {
    if (/^0\d{10}$/.test(digits)) digits = digits.slice(1)
    if (digits.length === 10) digits = '91' + digits
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : ''
}

export function followUpText(invoice: FollowUpInvoice, reason: keyof typeof reasons, origin?: string) {
  const amount = invoice.balance.toLocaleString('en-IN', {style: 'currency', currency: 'INR'})
  const question = {
    payment: 'Could you confirm the expected payment date?',
    approval: 'Is there a purchase order, approval or document you need from us to process this?',
    milestone: 'Before we start the next milestone, could you confirm when this balance will be cleared?',
  }[reason]
  const link = invoice.token && origin ? '\n\nInvoice: ' + new URL('/invoice/' + encodeURIComponent(invoice.token), origin).href : ''
  return `Hi ${invoice.name},\n\nInvoice ${invoice.number} has an outstanding balance of ${amount} (due ${invoice.dueDate}). ${question}${link}\n\nThank you!`
}
