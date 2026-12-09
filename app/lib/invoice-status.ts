type Balance = { document_kind?: string; status: string; due_date: string | null; amount_due: number | string | null }

export function indiaDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date)
}

export function hasOutstandingBalance(invoice: Balance) {
  return (!invoice.document_kind || invoice.document_kind === 'tax_invoice') && !['draft', 'cancelled', 'paid'].includes(invoice.status) && Number(invoice.amount_due) > 0
}

export function isOverdue(invoice: Balance, today: string) {
  return hasOutstandingBalance(invoice) &&
    (invoice.status === 'overdue' || Boolean(invoice.due_date && invoice.due_date < today))
}
