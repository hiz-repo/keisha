import assert from 'node:assert/strict'
import { test } from 'node:test'
import { split, UNITS, type SplitInput } from '../src/split.ts'

const run = (input: Partial<SplitInput>) =>
  split({
    total: 32000,
    counts: [2, 4, 3],
    slope: 0.3,
    unit: 'auto',
    rounding: 'over',
    ...input,
  })

test('完全平等なら全員同額', () => {
  const { amounts, diff } = run({ slope: 0 })
  assert.deepEqual(amounts, [3600, 3600, 3600])
  assert.equal(diff, 400)
})

test('傾斜が最大なら先頭のグループだけが払う', () => {
  assert.deepEqual(run({ slope: 1 }).amounts, [16000, 0, 0])
  assert.deepEqual(run({ slope: 1, counts: [2, 6] }).amounts, [16000, 0])
  assert.deepEqual(
    run({ slope: 1, counts: [2, 1, 1, 1, 9] }).amounts,
    [16000, 0, 0, 0, 0],
  )
})

test('0人のグループは無視され、次のグループが先頭になる', () => {
  assert.deepEqual(run({ slope: 1, counts: [0, 4, 3] }).amounts, [0, 8000, 0])
})

test('一般的な飲み会では1000円単位になる', () => {
  for (const total of [24500, 32000, 48600]) {
    assert.equal(run({ total }).unit, 1000)
  }
})

test('未入力や0人でも壊れない', () => {
  assert.deepEqual(run({ total: 0 }).amounts, [0, 0, 0])
  assert.deepEqual(run({ counts: [0, 0] }).amounts, [0, 0])
})

test('どの入力でも単位・端数の向き・大小関係を守る', () => {
  const totals = [1, 999, 3333, 27350, 48600, 123456, 99999999]
  const sizes = [[1], [1, 3], [2, 4, 3], [0, 5, 1], [3, 1, 4, 1, 5, 9, 2]]
  for (const total of totals)
    for (const counts of sizes)
      for (const unit of ['auto', ...UNITS] as const)
        for (const rounding of ['over', 'under'] as const)
          for (let slope = 0; slope <= 100; slope += 5) {
            const r = run({ total, counts, unit, rounding, slope: slope / 100 })
            const label = JSON.stringify({
              total,
              counts,
              unit,
              rounding,
              slope,
            })
            const sum = r.amounts.reduce((s, a, i) => s + a * counts[i], 0)
            assert.equal(sum - total, r.diff, label)
            assert.ok(rounding === 'over' ? r.diff >= 0 : r.diff <= 0, label)
            assert.ok(
              r.amounts.every((a) => a >= 0 && a % r.unit === 0),
              label,
            )
            const active = r.amounts.filter((_, i) => counts[i] > 0)
            assert.ok(
              active.every((a, i) => i === 0 || a <= active[i - 1]),
              label,
            )
          }
})
