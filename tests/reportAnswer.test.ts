import test from 'node:test'
import assert from 'node:assert/strict'
import { reportAnswerStatus, selectReportAnswer } from '../src/lib/reportAnswer.ts'

test('스크립트가 없어도 분석 실패, 미제출, 분석 완료를 구분한다', () => {
  for (const status of ['FAILED', null, 'DONE'] as const) {
    assert.equal(reportAnswerStatus({ status, transcript: null }), status)
  }
})

test('구버전 응답은 빈 문자열도 제출로 처리한다', () => {
  assert.equal(reportAnswerStatus({ transcript: '' }), 'DONE')
  assert.equal(reportAnswerStatus({ transcript: null }), null)
})

test('저장된 질문이 실패 또는 미제출이면 첫 완료 질문을 선택한다', () => {
  const answers = [{ status: 'FAILED' }, { status: null }, { status: 'DONE' }, { status: 'DONE' }] as const
  assert.equal(selectReportAnswer([...answers], 0), 2)
  assert.equal(selectReportAnswer([...answers], 1), 2)
  assert.equal(selectReportAnswer([...answers], 3), 3)
  assert.equal(selectReportAnswer(answers.slice(0, 2), 0), -1)
})
