import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupByIsoWeek } from '../src/data/weekGroups.ts'

const names = (dates: string[], today: Date) => groupByIsoWeek(dates.map((assignedDate) => ({ assignedDate })), today).map((g) => `${g.name}:${g.rows.length}`)

test('이번 주 · 지난주 · 이전으로 묶는다', () => {
  // 2026-11-20(금) 기준: 이번 주는 11-16(월)부터
  assert.deepEqual(names(['2026-11-20', '2026-11-16', '2026-11-15', '2026-11-09', '2026-11-08'], new Date(2026, 10, 20)), ['이번 주:2', '지난주:2', '이전:1'])
})

test('해가 바뀌어도 맞게 묶는다', () => {
  // 2027-01-04(월) 기준: 2026-12-31(목)은 지난주, 2026-12-20은 이전
  assert.deepEqual(names(['2027-01-04', '2026-12-31', '2026-12-20'], new Date(2027, 0, 4)), ['이번 주:1', '지난주:1', '이전:1'])
})
