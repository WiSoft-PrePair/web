import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerAttemptsReducer, createAnswerAttempts, PENDING_ATTEMPT } from '../src/lib/answerAttempts.ts'

const first = { id: 'a1', answer: '첫 답변', date: '12.08 (화)' }
const second = { id: 'a2', answer: '두 번째 답변', date: '12.08 (화)' }

test('질문을 열면 가장 최근 답변을 선택하고, 이전 답변을 직접 고를 수 있다', () => {
  const initial = createAnswerAttempts([first, second])
  assert.equal(initial.selectedId, second.id)
  const selected = answerAttemptsReducer(initial, { type: 'select', id: first.id })
  assert.equal(selected.selectedId, first.id)
  assert.deepEqual(selected.attempts, [first, second])
})

test('새 답변은 생성 중인 차수를 선택하고, 저장되면 같은 차수의 완성본으로 교체한다', () => {
  const sending = answerAttemptsReducer(createAnswerAttempts([first]), { type: 'submit', text: second.answer })
  assert.equal(sending.selectedId, PENDING_ATTEMPT)
  assert.equal(sending.pending, second.answer)
  const completed = answerAttemptsReducer(sending, { type: 'complete', answer: second })
  assert.equal(completed.selectedId, second.id)
  assert.equal(completed.pending, null)
  assert.deepEqual(completed.attempts, [first, second])
})

test('생성 중 이전 답변으로 이동해도 새 피드백이 현재 선택을 빼앗지 않는다', () => {
  let state = answerAttemptsReducer(createAnswerAttempts([first]), { type: 'submit', text: second.answer })
  state = answerAttemptsReducer(state, { type: 'select', id: first.id })
  state = answerAttemptsReducer(state, { type: 'complete', answer: second })
  assert.equal(state.selectedId, first.id)
  assert.equal(state.attempts.length, 2)
})

test('제출 실패 시 생성 중 차수만 사라지고 기존 답변으로 돌아간다', () => {
  const state = answerAttemptsReducer(createAnswerAttempts([first]), { type: 'submit', text: second.answer })
  const failed = answerAttemptsReducer(state, { type: 'fail' })
  assert.equal(failed.selectedId, first.id)
  assert.equal(failed.pending, null)
  assert.deepEqual(failed.attempts, [first])
  const empty = answerAttemptsReducer(answerAttemptsReducer(createAnswerAttempts([]), { type: 'submit', text: '처음' }), { type: 'fail' })
  assert.equal(empty.selectedId, null)
  assert.deepEqual(empty.attempts, [])
})

test('실패 전에 이전 차수를 보고 있었다면 그 선택을 유지한다', () => {
  let state = answerAttemptsReducer(createAnswerAttempts([first, second]), { type: 'submit', text: '세 번째' })
  state = answerAttemptsReducer(state, { type: 'select', id: first.id })
  state = answerAttemptsReducer(state, { type: 'fail' })
  assert.equal(state.selectedId, first.id)
})
