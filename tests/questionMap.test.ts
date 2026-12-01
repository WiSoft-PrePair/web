import assert from 'node:assert/strict'
import { test } from 'node:test'
import { instantDate, sentences, shortDate, TAG_CODE, tagName, toItem } from '../src/lib/questionMap.ts'

test('분류 코드와 화면 이름을 서로 바꾼다', () => {
  assert.equal(TAG_CODE['기술 이해'], 'CONCEPT')
  assert.equal(tagName('PROBLEM_SOLVING'), '문제 해결')
  assert.equal(tagName('COLLABORATION'), '협업')
  assert.equal(tagName('AI'), 'AI 활용')
})

test('날짜를 "월.일 (요일)"로 바꾼다', () => {
  assert.equal(shortDate('2026-11-05'), '11.05 (목)')
  assert.equal(shortDate('2026-11-22'), '11.22 (일)')
})

test('답하지 않은 질문은 점수가 없다', () => {
  const item = toItem({ id: 'a', tag: 'AI', question: 'q', status: 'UNANSWERED', best_score: null, assigned_date: '2026-11-20' })
  assert.equal(item.score, undefined)
  assert.equal(item.tag, 'AI 활용')
  assert.equal(item.date, '11.20 (금)')
})

test('서버 시각을 기기 시간 기준 날짜로 바꾼다', () => {
  const iso = '2026-11-20T03:00:00Z'
  const d = new Date(iso)
  const expected = `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${'일월화수목금토'[d.getDay()]})`
  assert.equal(instantDate(iso), expected)
})

test('질문을 문장 끝에서 나눈다', () => {
  assert.deepEqual(sentences('멱등성이란 무엇인가요? 예를 들어 설명해 주세요.'), ['멱등성이란 무엇인가요?', '예를 들어 설명해 주세요.'])
  assert.deepEqual(sentences('한 문장짜리 질문인가요?'), ['한 문장짜리 질문인가요?'])
  assert.deepEqual(sentences('버전 1.2를 쓸 때는요?'), ['버전 1.2를 쓸 때는요?'])
})
