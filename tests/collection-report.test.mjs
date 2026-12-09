import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { readAllRows } from '../app/lib/read-all-rows.ts'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === './invoice-status' ? './invoice-status.ts' : specifier, context)
  },
})
const { collectionReport, cashAfterFollowUp } = await import('../app/lib/collection-report.ts')
hooks.deregister()

const firstOfDecember = new Date('2026-11-30T18:30:10Z')
const issued = {
  id: 'invoice', client_id: 'client', clientName: 'Studio', status: 'partially_paid',
  document_kind: 'tax_invoice', total_amount: 10000, amount_due: 5000,
  issue_date: '2026-11-01', due_date: '2026-11-30', credit_applied_at: null,
}
const credit = { ...issued, id: 'credit', status: 'sent', document_kind: 'credit_note', total_amount: 2000,
  amount_due: 0, credit_applied_at: firstOfDecember.toISOString() }
const receipts = [
  { id: 'before', invoice_id: 'invoice', amount: 1000, withheld_amount: 0, paid_at: '2026-11-30T18:29:59Z' },
  { id: 'after', invoice_id: 'invoice', amount: 1700, withheld_amount: 300, paid_at: '2026-11-30T18:30:00Z' },
  { id: 'future', invoice_id: 'invoice', amount: 5000, withheld_amount: null, paid_at: '2026-12-03T00:00:00Z' },
]

test('reports separate receipts, withholding and posted credits across Indian month boundaries', () => {
  const docs = [issued, credit,
    { ...credit, id: 'unapplied', credit_applied_at: null },
    { ...issued, id: 'proposal', document_kind: 'proforma' },
    { ...issued, id: 'draft', status: 'draft' },
    { ...issued, id: 'void', status: 'cancelled' },
  ]
  const report = collectionReport(docs, receipts, [
    { id: 'expense', amount: 65, expense_date: '2026-12-01' },
    { id: 'future', amount: 200, expense_date: '2026-12-02' },
  ], firstOfDecember)
  assert.equal(report.totalRevenue, 10000)
  assert.equal(report.totalOutstanding, 5000)
  assert.equal(report.totalCredits, 2000)
  assert.equal(report.totalCollected, 2700)
  assert.equal(report.totalWithheld, 300)
  assert.equal(report.totalExpenses, 65)
  assert.equal(report.agingBuckets['1-30'], 5000)
  assert.deepEqual(report.clientBreakdown, [{ id: 'client', name: 'Studio', count: 1, total: 10000, credits: 2000, paid: 2700 }])
  assert.deepEqual(report.monthlyRevenue.slice(-2).map(m => [m.key, m.invoiced, m.credits, m.collected, m.expenses]), [
    ['2026-11', 10000, 0, 1000, 0], ['2026-12', 0, 2000, 1700, 65],
  ])
})

test('legacy receipts stay in client and cash totals after a document is cancelled', () => {
  const report = collectionReport([{ ...issued, status: 'cancelled' }], receipts, [], firstOfDecember)
  assert.equal(report.totalRevenue, 0)
  assert.equal(report.totalCollected, 2700)
  assert.equal(report.clientBreakdown[0].paid, 2700)
})

test('several reminders count each subsequent receipt once and ignore opening WhatsApp', () => {
  const notices = [
    { invoice_id: 'invoice', status: 'delivered', sent_at: '2026-11-30T18:30:01Z' },
    { invoice_id: 'invoice', status: 'sent', sent_at: '2026-11-30T18:30:00Z' },
    { invoice_id: 'invoice', status: 'scheduled', sent_at: null },
    { invoice_id: 'invoice', status: 'opened', sent_at: '2026-11-20T00:00:00Z' },
  ]
  assert.equal(cashAfterFollowUp(notices, receipts, firstOfDecember), 1700)
  assert.equal(cashAfterFollowUp([], receipts, firstOfDecember), 0)
})

test('keyset paging reads through short pages and propagates database failures', async () => {
  const records = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }))
  const cursors = []
  function query(cursor = '') {
    return {
      gt(column, value) {
        assert.equal(column, 'id')
        return query(value)
      },
      order(column) {
        assert.equal(column, 'id')
        return { limit: () => {
          cursors.push(cursor)
          return { data: records.filter(row => row.id > cursor).slice(0, 2), error: null }
        } }
      },
    }
  }
  assert.deepEqual(await readAllRows(query), records)
  assert.deepEqual(cursors, ['', 'b', 'd', 'e'])
  await assert.rejects(readAllRows(() => ({
    order: () => ({ limit: () => ({ error: { message: 'Offline' }, data: null }) }),
  })), /Offline/)
})
