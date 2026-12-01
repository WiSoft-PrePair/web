import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSpeechInput, type Recognition, type SpeechStatus } from '../src/lib/speechInput.ts'

function setup() {
  let text = '기존 답변'
  let status: SpeechStatus = 'idle'
  let error = ''
  let starts = 0
  let aborts = 0
  const recognitions: Recognition[] = []
  const input = createSpeechInput(() => {
    const recognition: Recognition = {
      lang: '', continuous: false, interimResults: false,
      onstart: null, onresult: null, onerror: null, onend: null,
      start() { starts++ }, stop() {}, abort() { aborts++ },
    }
    recognitions.push(recognition)
    return recognition
  }, {
    onText(value) { text = value },
    onStatus(value) { status = value },
    onError(value) { error = value },
  })
  return { input, recognitions, text: () => text, status: () => status, error: () => error, starts: () => starts, aborts: () => aborts }
}

const result = (...texts: string[]) => ({ results: texts.map(transcript => ({ 0: { transcript } })) })

test('revises interim speech without duplicating or replacing existing text', () => {
  const s = setup()
  s.input.start(s.text())
  const r = s.recognitions[0]
  r.onstart?.()
  r.onresult?.(result('팀'))
  r.onresult?.(result('팀 프로젝트를 했습니다.'))
  r.onresult?.(result('팀 프로젝트를 했습니다.', '문제를 해결했습니다.'))
  assert.equal(s.text(), '기존 답변 팀 프로젝트를 했습니다. 문제를 해결했습니다.')
  assert.equal(s.status(), 'listening')
  assert.equal(r.lang, 'ko-KR')
})

test('waits for final stop results before allowing another session', () => {
  const s = setup()
  s.input.start(s.text())
  s.input.start('ignored')
  assert.equal(s.starts(), 1)
  const r = s.recognitions[0]
  s.input.stop()
  r.onstart?.()
  assert.equal(s.status(), 'stopping')
  r.onresult?.(result('마지막 문장'))
  r.onend?.()
  assert.equal(s.status(), 'idle')
  s.input.start(s.text())
  s.recognitions[1].onresult?.(result('다음 문장'))
  assert.equal(s.text(), '기존 답변 마지막 문장 다음 문장')
})

test('disposal releases the microphone and ignores queued callbacks', () => {
  const s = setup()
  s.input.start(s.text())
  const r = s.recognitions[0]
  const queuedResult = r.onresult
  const queuedError = r.onerror
  s.input.dispose()
  queuedResult?.(result('늦은 결과'))
  queuedError?.({ error: 'network' })
  assert.equal(s.aborts(), 1)
  assert.equal(s.text(), '기존 답변')
  assert.equal(s.error(), '')
})

test('recognition errors preserve the draft, await end, and allow retry', () => {
  for (const code of ['not-allowed', 'audio-capture', 'network', 'no-speech', 'service-not-allowed', 'language-not-supported', 'unknown']) {
    const s = setup()
    s.input.start(s.text())
    s.recognitions[0].onerror?.({ error: code })
    assert.ok(s.error().length > 0, code)
    assert.equal(s.text(), '기존 답변')
    assert.equal(s.status(), 'stopping')
    s.recognitions[0].onend?.()
    s.input.start(s.text())
    assert.equal(s.starts(), 2)
    assert.equal(s.error(), '')
  }
})

test('empty results preserve the original whitespace and blank drafts have no leading separator', () => {
  const s = setup()
  s.input.start('답변\n')
  s.recognitions[0].onresult?.(result(''))
  assert.equal(s.text(), '답변\n')
  s.recognitions[0].onresult?.(result('다음'))
  assert.equal(s.text(), '답변\n다음')
  s.recognitions[0].onend?.()
  s.input.start('')
  s.recognitions[1].onresult?.(result('첫 문장'))
  assert.equal(s.text(), '첫 문장')
})

test('synchronous start failure returns to idle without losing text', () => {
  let status: SpeechStatus = 'idle'
  let error = ''
  const input = createSpeechInput(() => { throw new Error('unavailable') }, {
    onText() { assert.fail('must preserve text') },
    onStatus(value) { status = value },
    onError(value) { error = value },
  })
  input.start('기존 답변')
  assert.equal(status, 'idle')
  assert.ok(error)
})

test('ending recognition preserves raw words without automatic correction', () => {
  const s = setup()
  s.input.start('직접 쓴 글\n')
  const recognition = s.recognitions[0]
  recognition.onresult?.(result('리엑트에서 같은 커리를 확인합니다'))
  recognition.onend?.()
  assert.equal(s.text(), '직접 쓴 글\n리엑트에서 같은 커리를 확인합니다')
  assert.equal(s.status(), 'idle')
})
