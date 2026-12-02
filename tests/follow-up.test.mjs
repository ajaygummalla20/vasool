import assert from 'node:assert/strict'
import test from 'node:test'
import { followUpText, whatsappNumber } from '../app/lib/follow-up.ts'

test('Indian and international WhatsApp destinations', () => {
  for (const input of ['9876543210', '+91 98765-43210', '0091 9876543210', '09876543210']) {
    assert.equal(whatsappNumber(input), '919876543210')
  }
  assert.equal(whatsappNumber('+1 (212) 555-0199'), '12125550199')
  for (const input of ['', 'unknown', '123']) assert.equal(whatsappNumber(input), '')
})

test('follow-ups preserve paise, include an available token and ask about the selected blocker', () => {
  const invoice = { name:'Maya', number:'INV-1', balance:18750.50, dueDate:'15 Nov 2026', token:'sample-token' }
  const message = followUpText(invoice, 'approval', 'https://example.test')
  for (const value of ['18,750.50','INV-1','15 Nov 2026','purchase order','https://example.test/invoice/sample-token']) assert.ok(message.includes(value))
  assert.match(followUpText(invoice, 'milestone'), /next milestone/)
  assert.doesNotMatch(followUpText({...invoice, token:null}, 'payment', 'https://example.test'), /https:/)
})
