import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createStreamingText } from '../src/lib/streamingText.ts'

function setup() {
  let text = ''
  const frames: (() => void)[] = []
  const stream = createStreamingText(value => { text = value }, callback => {
    let cancelled = false
    frames.push(() => { if (!cancelled) callback() })
    return () => { cancelled = true }
  })
  return { stream, text: () => text, tick: () => frames.shift()?.(), drain: () => { for (let i = 0; frames.length && i < 50; i++) frames.shift()?.() } }
}

test('reveals Korean speech progressively while retaining the existing draft', () => {
  const s = setup()
  s.stream.reset('직접 쓴 글\n')
  s.stream.update('직접 쓴 글\n안녕하세요')
  s.tick()
  assert.equal(s.text(), '직접 쓴 글\n안')
  s.tick()
  assert.equal(s.text(), '직접 쓴 글\n안녕')
  s.drain()
  assert.equal(s.text(), '직접 쓴 글\n안녕하세요')
})

test('replaces revised interim speech and handles shorter results without duplication', () => {
  const s = setup()
  s.stream.update('안녕하새요')
  s.tick()
  s.tick()
  s.stream.update('안녕하세요 반갑습니다')
  s.drain()
  assert.equal(s.text(), '안녕하세요 반갑습니다')
  s.stream.update('안녕하세요')
  s.drain()
  assert.equal(s.text(), '안녕하세요')
})

test('flushes the complete latest transcript immediately on stop', () => {
  const s = setup()
  s.stream.update('아직 화면에 다 나타나지 않은 마지막 문장')
  s.tick()
  s.stream.flush()
  assert.equal(s.text(), '아직 화면에 다 나타나지 않은 마지막 문장')
  s.drain()
  assert.equal(s.text(), '아직 화면에 다 나타나지 않은 마지막 문장')
})

test('resetting for another session invalidates old frames and preserves manual edits', () => {
  const s = setup()
  s.stream.update('이전 결과')
  s.stream.reset('수정한 답변 ')
  s.stream.update('수정한 답변 새 결과')
  s.drain()
  assert.equal(s.text(), '수정한 답변 새 결과')
})

test('never splits emoji graphemes and bounds long bursts to sixteen frames', () => {
  const s = setup()
  s.stream.update('👩‍💻안녕')
  s.tick()
  assert.equal(s.text(), '👩‍💻')
  s.stream.flush()
  s.drain()
  s.stream.update('긴 답변입니다. '.repeat(100))
  for (let i = 0; i < 16; i++) s.tick()
  assert.equal(s.text(), '긴 답변입니다. '.repeat(100))
})

test('disposal prevents queued or future updates from reaching the editor', () => {
  const s = setup()
  s.stream.update('늦게 도착한 문장')
  s.stream.dispose()
  s.drain()
  s.stream.update('새 문장')
  s.stream.flush()
  assert.equal(s.text(), '')
})
