import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSseParser } from '../src/lib/sse.ts'

// 실제 서버 응답 모양: data: 뒤 공백 없음, 첫 조각은 빈 값, 줄바꿈이 든 조각은 data: 줄이 여러 개
const RAW = 'event:chunk\ndata:\n\nevent:chunk\ndata:{\ndata:\n\nevent:chunk\ndata:"summary":"핵심\n\nevent:done\ndata:{"data":{"id":"a1"},"message":"답변을 제출했습니다."}\n\n'
const EXPECTED = [
  ['chunk', ''],
  ['chunk', '{\n'],
  ['chunk', '"summary":"핵심'],
  ['done', '{"data":{"id":"a1"},"message":"답변을 제출했습니다."}'],
]

const run = (pieces: string[]) => {
  const events: string[][] = []
  const push = createSseParser((event, data) => events.push([event, data]))
  pieces.forEach(push)
  return events
}

test('한 번에 받은 스트림을 이벤트로 나눈다', () => {
  assert.deepEqual(run([RAW]), EXPECTED)
})

test('어느 위치에서 잘려 와도 결과가 같다', () => {
  for (let i = 1; i < RAW.length; i++) assert.deepEqual(run([RAW.slice(0, i), RAW.slice(i)]), EXPECTED)
  assert.deepEqual(run([...RAW]), EXPECTED)
})

test('\\r\\n 줄 끝이 둘로 나뉘어 와도 같다', () => {
  const crlf = RAW.replaceAll('\n', '\r\n')
  for (let i = 1; i < crlf.length; i++) assert.deepEqual(run([crlf.slice(0, i), crlf.slice(i)]), EXPECTED)
})

test('콜론 뒤 공백은 한 칸만 지우고(두 칸이면 한 칸 남음), 빈 줄이 오기 전 이벤트는 내보내지 않는다', () => {
  assert.deepEqual(run(['event: chunk\ndata: 답변\n\nevent:chunk\ndata:  답변\n\nevent:chunk\ndata:끝나지 않음']), [
    ['chunk', '답변'],
    ['chunk', ' 답변'],
  ])
})
