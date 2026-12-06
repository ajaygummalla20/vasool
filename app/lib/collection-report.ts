import { hasOutstandingBalance, indiaDate } from './invoice-status'

export type ReportInvoice = {
  id: string
  client_id: string | null
  clientName: string
  status: string
  document_kind: string
  credit_applied_at: string | null
  total_amount: number
  amount_due: number
  issue_date: string
  due_date: string
}
export type Receipt = { id: string; invoice_id: string; amount: number; withheld_amount: number | null; paid_at: string }
type Expense = { id: string; amount: number; expense_date: string }

export function collectionReport(documents: ReportInvoice[], receipts: Receipt[], expenses: Expense[], now = new Date()) {
  const today = indiaDate(now)
  const issued = documents.filter(i => i.document_kind === 'tax_invoice' && !['draft', 'cancelled'].includes(i.status))
  const credits = documents.filter(i => i.document_kind === 'credit_note' && i.credit_applied_at && i.status !== 'cancelled')
  const clients = new Map<string, { id: string; name: string; total: number; credits: number; paid: number; count: number }>()
  function account(inv: ReportInvoice) {
    const id = inv.client_id || 'unassigned'
    let entry = clients.get(id)
    if (!entry) {
      entry = { id, name: inv.clientName, total: 0, credits: 0, paid: 0, count: 0 }
      clients.set(id, entry)
    }
    return entry
  }
  const documentsById = new Map(documents.map(i => [i.id, i]))
  const agingBuckets = { '1-30': 0, '31-60': 0, '61-90': 0, '91+': 0 }
  let totalOutstanding = 0
  for (const invoice of issued) {
    const entry = account(invoice)
    entry.total += Number(invoice.total_amount)
    entry.count++
    if (!hasOutstandingBalance(invoice)) continue
    totalOutstanding += Number(invoice.amount_due)
    const days = (Date.parse(today) - Date.parse(invoice.due_date)) / 86400000
    if (days > 0) agingBuckets[days <= 30 ? '1-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '91+'] += Number(invoice.amount_due)
  }
  for (const credit of credits) account(credit).credits += Number(credit.total_amount)
  const [year, month] = today.split('-').map(Number)
  const monthlyRevenue = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(Date.UTC(year, month - 6 + i, 1))
    return { key: start.toISOString().slice(0, 7), label: start.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }), invoiced: 0, credits: 0, collected: 0, expenses: 0 }
  })
  const months = new Map(monthlyRevenue.map(m => [m.key, m]))
  for (const invoice of issued) {
    const m = months.get(invoice.issue_date.slice(0, 7))
    if (m) m.invoiced += Number(invoice.total_amount)
  }
  for (const credit of credits) {
    const m = months.get(indiaDate(new Date(credit.credit_applied_at!)).slice(0, 7))
    if (m) m.credits += Number(credit.total_amount)
  }
  let totalCollected = 0
  let totalWithheld = 0
  for (const payment of receipts) {
    if (Date.parse(payment.paid_at) > now.getTime()) continue
    const amount = Number(payment.amount)
    totalCollected += amount
    totalWithheld += Number(payment.withheld_amount || 0)
    const document = documentsById.get(payment.invoice_id)
    if (document) account(document).paid += amount
    const m = months.get(indiaDate(new Date(payment.paid_at)).slice(0, 7))
    if (m) m.collected += amount
  }
  let totalExpenses = 0
  for (const expense of expenses) {
    if (expense.expense_date > today) continue
    totalExpenses += Number(expense.amount)
    const m = months.get(expense.expense_date.slice(0, 7))
    if (m) m.expenses += Number(expense.amount)
  }
  return {
    totalRevenue: issued.reduce((sum, i) => sum + Number(i.total_amount), 0),
    totalCredits: credits.reduce((sum, i) => sum + Number(i.total_amount), 0),
    totalOutstanding, totalWithheld, totalCollected, totalExpenses, agingBuckets, monthlyRevenue,
    clientBreakdown: [...clients.values()].sort((a, b) => b.total - a.total),
  }
}

type FollowUp = { invoice_id: string; status: string; sent_at: string | null }
export function cashAfterFollowUp(reminders: FollowUp[], receipts: Pick<Receipt, 'invoice_id' | 'amount' | 'paid_at'>[], now = new Date()) {
  const earliest = new Map<string, number>()
  for (const reminder of reminders) {
    if (!reminder.sent_at || !['sent', 'delivered'].includes(reminder.status)) continue
    const time = Date.parse(reminder.sent_at)
    earliest.set(reminder.invoice_id, Math.min(time, earliest.get(reminder.invoice_id) ?? Infinity))
  }
  return receipts.reduce((sum, receipt) => {
    const at = Date.parse(receipt.paid_at)
    return at >= (earliest.get(receipt.invoice_id) ?? Infinity) && at <= now.getTime() ? sum + Number(receipt.amount) : sum
  }, 0)
}
