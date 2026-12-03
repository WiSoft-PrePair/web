import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parsePartialJson } from '../src/lib/partialJson.ts'

const FULL = '{"comments":[{"phrase":"같은 클래스","content":"원인을 잘 짚었어요"}],"summary":"핵심은 맞아요","guide":"- 예시를 더하세요\\n- 순서를 정리하세요","followUps":["전파 옵션은?"]}'

test('완성된 JSON은 그대로 읽는다', () => {
  assert.deepEqual(parsePartialJson(FULL), JSON.parse(FULL))
})

test('어디서 잘려도 오류 없이 읽고, 읽은 값은 완성본의 앞부분이다', () => {
  const full = JSON.parse(FULL)
  for (let i = 1; i <= FULL.length; i++) {
    const v = parsePartialJson(FULL.slice(0, i)) as Record<string, unknown> | undefined
    if (v === undefined) continue
    if (typeof v.summary === 'string') assert.ok(full.summary.startsWith(v.summary), `summary @${i}`)
    if (typeof v.guide === 'string') assert.ok(full.guide.startsWith(v.guide), `guide @${i}`)
  }
})

test('쓰는 중인 문자열은 지금까지 온 글자만큼 보인다', () => {
  assert.deepEqual(parsePartialJson('{"comments":[],"summary":"핵심은 맞'), { comments: [], summary: '핵심은 맞' })
})

test('키만 오고 값이 아직이면 그 키는 빼거나 null로 둔다', () => {
  assert.deepEqual(parsePartialJson('{"comments":[],"summ'), { comments: [] })
  assert.deepEqual(parsePartialJson('{"comments":[],"summary":'), { comments: [], summary: null })
})

test('잘린 이스케이프는 떼고 읽는다', () => {
  assert.deepEqual(parsePartialJson('{"guide":"- 첫째\\'), { guide: '- 첫째' })
  assert.deepEqual(parsePartialJson('{"guide":"가\\u00'), { guide: '가' })
})

test('아무것도 못 읽으면 undefined', () => {
  assert.equal(parsePartialJson(''), undefined)
  assert.equal(parsePartialJson('   '), undefined)
})
