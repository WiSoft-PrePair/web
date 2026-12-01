export type SpeechStatus = 'idle' | 'starting' | 'listening' | 'stopping'

// Keep the browser boundary local: TypeScript's DOM library does not include
// SpeechRecognition consistently, including its prefixed Chrome constructor.
export type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => Recognition

export function getRecognitionConstructor(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined
  const browser = window as Window & {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

const ERRORS: Record<string, string> = {
  'not-allowed': '마이크 권한이 필요해요. 주소창의 사이트 설정에서 마이크를 허용해 주세요.',
  'service-not-allowed': '음성 인식 서비스를 사용할 수 없어요. Chrome에서 다시 시도해 주세요.',
  'audio-capture': '마이크를 찾을 수 없어요. 연결 상태와 다른 앱에서 사용 중인지 확인해 주세요.',
  network: '음성 입력에 연결하지 못했으니 Chrome에서 인터넷 연결과 마이크 권한을 확인해 주세요.',
  'no-speech': '목소리가 들리지 않았어요. 마이크를 누르고 다시 말해 주세요.',
  'language-not-supported': '이 환경에서는 한국어 음성 인식을 지원하지 않아요. 직접 입력해 주세요.',
}

export function createSpeechInput(
  createRecognition: () => Recognition,
  callbacks: {
    onText: (text: string) => void
    onStatus: (status: SpeechStatus) => void
    onError: (message: string) => void
  },
) {
  let active: Recognition | null = null
  let stopping = false

  function release() {
    const recognition = active
    active = null
    if (!recognition) return
    recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null
    try { recognition.abort() } catch { /* Already disconnected. */ }
  }

  return {
    start(base: string) {
      if (active) return
      callbacks.onError('')
      callbacks.onStatus('starting')
      stopping = false
      try {
        const recognition = createRecognition()
        active = recognition
        recognition.lang = 'ko-KR'
        recognition.continuous = true
        recognition.interimResults = true
        recognition.onstart = () => {
          if (active === recognition && !stopping) callbacks.onStatus('listening')
        }
        recognition.onresult = (event) => {
          if (active !== recognition) return
          // Results contain the whole session, including revised interim text.
          // Rebuild from the original draft instead of appending each event.
          const speech = Array.from(event.results, result => result[0].transcript.trim()).filter(Boolean).join(' ')
          const separator = base && !/\s$/.test(base) ? ' ' : ''
          callbacks.onText(speech ? `${base}${separator}${speech}` : base)
        }
        recognition.onerror = (event) => {
          if (active !== recognition) return
          stopping = true
          callbacks.onStatus('stopping')
          if (event.error !== 'aborted') {
            callbacks.onError(ERRORS[event.error] ?? '음성 인식을 완료하지 못했어요. 다시 시도하거나 직접 입력해 주세요.')
          }
        }
        recognition.onend = () => {
          if (active !== recognition) return
          active = null
          recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null
          callbacks.onStatus('idle')
        }
        recognition.start()
      } catch {
        release()
        callbacks.onError('음성 입력을 시작하지 못했어요. Chrome에서 열고 주소창의 사이트 설정에서 마이크를 허용한 뒤 다시 시도해 주세요.')
        callbacks.onStatus('idle')
      }
    },
    stop() {
      if (!active || stopping) return
      stopping = true
      callbacks.onStatus('stopping')
      // stop(), unlike abort(), allows the last recognition result to arrive.
      try { active.stop() } catch {
        release()
        callbacks.onError('음성 입력이 종료됐어요. 답변을 확인해 주세요.')
        callbacks.onStatus('idle')
      }
    },
    dispose: release,
  }
}
