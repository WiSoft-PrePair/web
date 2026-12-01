import { useEffect, useRef, useState } from 'react'
import { createSpeechInput, getRecognitionConstructor, type SpeechStatus } from '../lib/speechInput'
import { createStreamingText } from '../lib/streamingText'

export function useSpeechInput(onChange: (value: string) => void) {
  const [supported] = useState(() => Boolean(getRecognitionConstructor()))
  const [status, setStatus] = useState<SpeechStatus>('idle')
  const [error, setError] = useState('')
  const controller = useRef<ReturnType<typeof createSpeechInput> | null>(null)
  const animate = useRef(false)

  useEffect(() => {
    const Constructor = getRecognitionConstructor()
    if (!Constructor) return
    const typing = createStreamingText(onChange)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const input = createSpeechInput(() => new Constructor(), {
      onText: value => {
        typing.update(value)
        if (!animate.current || reducedMotion) typing.flush()
      },
      onStatus: next => {
        animate.current = next === 'starting' || next === 'listening'
        // Commit every recognized character before editing/submission unlocks.
        if (!animate.current) typing.flush()
        setStatus(next)
      },
      onError: setError,
    })
    controller.current = {
      ...input,
      start(value) {
        typing.reset(value)
        input.start(value)
      },
    }
    return () => {
      controller.current = null
      animate.current = false
      input.dispose()
      typing.flush()
      typing.dispose()
    }
  }, [onChange])

  function start(value: string) {
    if (!supported) {
      setError('이 브라우저에서는 음성 입력을 지원하지 않아요. Chrome에서 다시 시도해 주세요.')
      return
    }
    if (!window.isSecureContext) {
      setError('음성 입력은 보안 연결(HTTPS)에서 사용할 수 있어요.')
      return
    }
    controller.current?.start(value)
  }

  return { supported, status, error, start, stop: () => controller.current?.stop() }
}
