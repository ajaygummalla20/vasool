import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate} from '../app/tools/balance.ts'
const check=(a,b,d='2026-12-29')=>calculate(a,b,d,'2026-12-30')
test('paise and calendar days',()=>{
assert.deepEqual(check('10.10','9.99'),{balance:0.11,days:1})
assert.deepEqual(check('10','10','2026-12-30'),{balance:0,days:0})
assert.deepEqual(check('10','','2027-01-01'),{balance:10,days:-2})
})
test('invalid values suppress reminders',()=>{
for(const value of ['-2','2.111','NaN','11','1e1'])assert.ok(check('10',value).error)
assert.ok(check('0','').error)
assert.ok(check('1','','2026-02-30').error)
})
