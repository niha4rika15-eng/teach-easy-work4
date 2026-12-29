import assert from 'node:assert/strict'
import test from 'node:test'
import { getDashboardPath } from '../lib/types'

test('only student and professor roles have dashboards', () => {
  assert.equal(getDashboardPath('professor'), '/professor')
  assert.equal(getDashboardPath('student'), '/student')
  assert.equal(getDashboardPath('admin'), '/student')
  assert.equal(getDashboardPath('unknown'), '/student')
})
