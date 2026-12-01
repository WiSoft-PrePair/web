import { motion } from 'motion/react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ThemeRoot } from '../components/AppShell'
import { BottomSheet } from '../components/BottomSheet'

type Status = 'loading' | 'ok' | 'denied' | 'none' | 'unsupported'

const stop = (s: MediaStream | null | undefined) => s?.getTracks().forEach((t) => t.stop())

/** 권한 거부 / 기기 없음 / 기타를 구분 */
function statusOf(e: unknown): Status {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  return 'none'
}

/** 작은 소리 막대 칸 수 */
const BARS = 5
/** 질문을 띄운 뒤 면접관이 읽는 시간 (목업) */
const SPEAK_SEC = 3

/**
 * 화상 면접 2단계 · 면접실 (밝은 흰 화면): 기기 확인과 면접을 한 화면에서.
 * 왼쪽 위 질문 카드, 가운데 AI 면접관 원 + 상태 문구 + 버튼(시작 전 = 면접 시작, 시작 뒤 = 답변 완료), 오른쪽 아래 내 카메라(작게),
 * 아래 가운데 마이크·스피커·카메라 알약(장치 이름 ▾) + 종료.
 * 면접 시작을 누르면 전체 화면으로 바꾼다(브라우저가 막으면 그냥 진행). 끝나거나 나가면 전체 화면을 푼다.
 * 마이크에서 소리가 잡혀야 시작할 수 있다. 카메라는 없어도 진행 가능하다.
 * TODO: interview-service 연동(질문·꼬리질문·TTS), 답변 녹음·음성 인식
 */
const questions = [
  '지원하는 직무와 관련해 본인을 간단히 소개해 주세요.',
  '최근 해결한 문제 하나와 그때 맡은 역할을 설명해 주세요.',
  '방금 말씀하신 문제를 해결할 때 그 방법을 선택한 이유는 무엇인가요?',
  '의견이 다른 팀원과 결론을 내린 경험을 말씀해 주세요.',
  '지원한 직무에서 가장 중요한 역량은 무엇이며, 어떻게 발휘할 수 있나요?',
] as const

export default function InterviewRoom() {
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const meter = useRef<HTMLSpanElement>(null)

  const [cam, setCam] = useState<MediaStream | null>(null)
  const [mic, setMic] = useState<MediaStream | null>(null)
  const [camStatus, setCamStatus] = useState<Status>('loading')
  const [micStatus, setMicStatus] = useState<Status>('loading')
  const [cams, setCams] = useState<MediaDeviceInfo[]>([])
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [heard, setHeard] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speakerChecked, setSpeakerChecked] = useState(false)
  const [speakerError, setSpeakerError] = useState('')
  const speakerContext = useRef<AudioContext | null>(null)
  const [camOn, setCamOn] = useState(true)
  const [micOn, setMicOn] = useState(true)

  // 면접 진행 상태
  const [started, setStarted] = useState(false)
  const [confirmingLeave, setConfirmingLeave] = useState(false) // 종료 버튼을 눌러 확인 창이 떠 있는지
  const [index, setIndex] = useState(0)
  const [seconds, setSeconds] = useState(0)
  // 지금 질문을 시작한 시각 (답변 시간 = 전체 - 이 값)
  const [questionStart, setQuestionStart] = useState(0)

  const live = useRef<{ cam: MediaStream | null; mic: MediaStream | null }>({ cam: null, mic: null })
  const deviceRequest = useRef({ cam: 0, mic: 0 })

  // 처음(과 '다시 시도') 권한 요청: 한 번에 요청하고, 실패하면 하나씩 다시
  useEffect(() => {
    const controller = new AbortController()
    const requested = { cam: ++deviceRequest.current.cam, mic: ++deviceRequest.current.mic }
    const keep = (kind: 'cam' | 'mic', s: MediaStream | null, status: Status) => {
      if (controller.signal.aborted || requested[kind] !== deviceRequest.current[kind]) return stop(s)
      stop(live.current[kind])
      live.current[kind] = s
      if (kind === 'cam') {
        setCam(s)
        setCamOn(true)
        setCamStatus(status)
      } else {
        setMic(s)
        setMicOn(true)
        setHeard(false)
        setMicStatus(status)
      }
    }
    ;(async () => {
      const md = navigator.mediaDevices
      if (!md?.getUserMedia) {
        keep('cam', null, 'unsupported')
        keep('mic', null, 'unsupported')
        return
      }
      try {
        const both = await md.getUserMedia({ video: true, audio: true })
        keep('cam', new MediaStream(both.getVideoTracks()), 'ok')
        keep('mic', new MediaStream(both.getAudioTracks()), 'ok')
      } catch {
        if (controller.signal.aborted) return
        const [v, a] = await Promise.allSettled([md.getUserMedia({ video: true }), md.getUserMedia({ audio: true })])
        keep('cam', v.status === 'fulfilled' ? v.value : null, v.status === 'fulfilled' ? 'ok' : statusOf(v.reason))
        keep('mic', a.status === 'fulfilled' ? a.value : null, a.status === 'fulfilled' ? 'ok' : statusOf(a.reason))
      }
      if (controller.signal.aborted) return
      const list = await md.enumerateDevices().catch(() => [])
      if (controller.signal.aborted) return
      setCams(list.filter((d) => d.kind === 'videoinput' && d.deviceId))
      setMics(list.filter((d) => d.kind === 'audioinput' && d.deviceId))
    })()
    return () => {
      controller.abort()
    }
  }, [attempt])

  // 지금 쓰는 스트림: 화면을 떠날 때 끈다
  useEffect(
    () => () => {
      deviceRequest.current.cam += 1
      deviceRequest.current.mic += 1
      stop(live.current.cam)
      stop(live.current.mic)
      live.current = { cam: null, mic: null }
    },
    [],
  )

  useEffect(() => {
    if (video.current) video.current.srcObject = cam
  }, [cam])

  // 마이크 소리 막대 (매 프레임 DOM만 갱신)
  useEffect(() => {
    if (!mic) return
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    ctx.createMediaStreamSource(mic).connect(analyser)
    const buf = new Float32Array(analyser.fftSize)
    const loop = { raf: 0, loud: 0 }
    const tick = () => {
      analyser.getFloatTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += v * v
      const level = Math.min(1, Math.sqrt(sum / buf.length) * 9)
      const lit = Math.round(level * BARS)
      meter.current?.querySelectorAll('span').forEach((el, i) => (el.dataset.on = String(i < lit)))
      // 잠깐 튄 잡음이 아니라 몇 프레임 이어지는 소리일 때 확인
      loop.loud = level > 0.22 ? loop.loud + 1 : 0
      if (loop.loud > 6) setHeard(true)
      loop.raf = requestAnimationFrame(tick)
    }
    loop.raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(loop.raf)
      void ctx.close()
    }
  }, [mic])

  // 진행 시간 (면접 시작 뒤부터)
  useEffect(() => {
    if (!started) return
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [started])

  const switchDevice = useCallback(async (kind: 'cam' | 'mic', deviceId: string) => {
    const requested = ++deviceRequest.current[kind]
    const constraints = kind === 'cam' ? { video: { deviceId: { exact: deviceId } } } : { audio: { deviceId: { exact: deviceId } } }
    try {
      const s = await navigator.mediaDevices.getUserMedia(constraints)
      if (requested !== deviceRequest.current[kind]) return stop(s)
      stop(live.current[kind])
      live.current[kind] = s
      if (kind === 'cam') {
        setCam(s)
        setCamStatus('ok')
        setCamOn(true)
      } else {
        setMic(s)
        setMicStatus('ok')
        setMicOn(true)
        setHeard(false)
      }
    } catch (e) {
      if (requested !== deviceRequest.current[kind]) return
      ;(kind === 'cam' ? setCamStatus : setMicStatus)(statusOf(e))
    }
  }, [])

  // 끄고 켜기: 장치를 놓지 않고 트랙만 멈춘다 (다시 켤 때 권한·지연 없음)
  const toggleCam = () => {
    if (!cam) return
    cam.getVideoTracks().forEach((t) => (t.enabled = !camOn))
    playToggle(!camOn)
    setCamOn(!camOn)
  }
  const toggleMic = () => {
    if (!mic) return
    mic.getAudioTracks().forEach((t) => (t.enabled = !micOn))
    playToggle(!micOn)
    setMicOn(!micOn)
  }

  const deviceOf = (s: MediaStream | null) => s?.getTracks()[0]?.getSettings().deviceId ?? ''
  const blocked = micStatus === 'denied' || micStatus === 'unsupported' || micStatus === 'none'
  const micReady = mic !== null && micOn && heard
  const ready = micReady && speakerChecked

  useEffect(() => () => {
    const context = speakerContext.current
    speakerContext.current = null
    if (context && context.state !== 'closed') void context.close().catch(() => {})
  }, [])

  const testSpeaker = async () => {
    let context: AudioContext | undefined
    setPlaying(true)
    setSpeakerError('')
    try {
      context = new AudioContext()
      speakerContext.current = context
      await playChime(context)
      if (speakerContext.current === context) setSpeakerChecked(true)
    } catch {
      if (!context || speakerContext.current === context) setSpeakerError('테스트음을 재생하지 못했어요. 다시 시도해 주세요.')
    } finally {
      if (!context || speakerContext.current === context) {
        speakerContext.current = null
        setPlaying(false)
        if (context && context.state !== 'closed') void context.close().catch(() => {})
      }
    }
  }

  const start = () => {
    if (!ready) return
    // 버튼을 누른 순간에만 전체 화면 요청이 허용된다. 거절되거나 지원하지 않으면 그냥 진행
    document.documentElement.requestFullscreen?.().catch(() => {})
    setStarted(true)
  }
  const exitFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }
  const leave = () => {
    exitFullscreen()
    navigate('/app/interview/new')
  }
  const last = index === questions.length - 1
  const next = () => {
    if (!started) return
    // 면접이 끝나면 카메라·마이크를 끄고 화상 면접 홈으로 돌아간다.
    if (last) {
      stop(cam)
      stop(mic)
      exitFullscreen()
      return navigate('/app/interview/new', { replace: true })
    }
    setIndex(index + 1)
    setQuestionStart(seconds)
  }
  const speaking = started && seconds - questionStart < SPEAK_SEC

  // 스페이스 키로도 다음으로 (버튼에 포커스가 있으면 버튼 자체 동작에 맡긴다)
  useEffect(() => {
    if (!started || confirmingLeave) return // 종료 확인 창이 떠 있으면 Space로 넘기지 않는다
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || (e.target as HTMLElement).closest('button, input, textarea, select')) return
      e.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 작은 소리 막대: 소리 크기만큼 칸이 찬다
  const meterBars = (ref: typeof meter) => (
    <span ref={ref} className="flex h-3 items-end gap-[2px]" aria-hidden>
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} data-on="false" style={{ height: `${40 + i * 15}%` }} className="w-[3px] rounded-full bg-tint/15 transition-colors duration-75 data-[on=true]:bg-toss" />
      ))}
    </span>
  )

  const micMessages: Partial<Record<Status, string>> = {
    unsupported: '이 브라우저에서는 마이크를 쓸 수 없어요.',
    none: '마이크를 연결한 뒤 다시 시도해 주세요.',
    denied: '브라우저에서 마이크 권한을 허용해 주세요.',
  }
  const deviceError = speakerError || (speakerChecked ? micMessages[micStatus] : undefined)

  return (
    <ThemeRoot className="relative h-svh overflow-hidden bg-[radial-gradient(ellipse_at_top,#edf5ff,#f8fbff_76%)] text-soft">
      {/* 왼쪽 위: 질문 카드 (시작 전에는 면접 안내) */}
      <section
        aria-live="polite"
        className={`absolute top-6 left-6 rounded-3xl bg-card shadow-card max-md:top-4 max-md:left-4 ${started ? 'w-[min(440px,calc(100vw-32px))] p-5' : 'w-[min(320px,calc(100vw-32px))] p-4'}`}
      >
        {started ? (
          <>
            <p className="flex items-baseline gap-1 pl-1 font-semibold text-paper">
              <span className="text-[17px]">질문 {index + 1}</span>
              <span className="text-[13px] font-medium text-mute">/{questions.length}</span>
            </p>
            <p className="mt-2.5 pl-1 text-[12px] text-mute">질문 내용</p>
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-2 pl-1 text-[14px] leading-[1.65] break-keep text-paper"
            >
              {questions[index]}
            </motion.div>
          </>
        ) : (
          // 시작 전: 몇 개 · 얼마나 걸리는지 + 진행 방법 세 줄 (색 없이 연한 번호 + 글)
          <>
            <p className="text-[16px] leading-snug font-semibold tracking-tight text-paper">곧 면접을 시작해요</p>
            <p className="mt-1.5 text-[12px] leading-4 text-mute tabular-nums">
              질문 {questions.length}개 · 약 10분
            </p>
            <ol className="mt-4 space-y-1.5 text-[13px] leading-5 break-keep text-sub">
              {['화면에 표시된 질문을 읽어 주세요.', '편하게 말로 답해 주세요.', '다 말했으면 답변 완료를 눌러 주세요.'].map((t, i) => (
                <li key={t} className="flex items-baseline gap-1">
                  <span aria-hidden="true" className="shrink-0 text-[12px] text-mute tabular-nums">{i + 1}.</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {/* 가운데: AI 면접관 원 + 상태 + 버튼 */}
      <main className="grid h-full place-items-center px-6">
        <div className={`flex flex-col items-center ${started ? 'translate-y-4' : ''}`}>
          <div className={`relative grid place-items-center ${started ? 'size-36' : 'size-28'}`}>
            <motion.span
              aria-hidden
              className="absolute inset-0 rounded-full bg-toss/15 blur-xl"
              animate={speaking ? { scale: [1, 1.18, 1], opacity: [0.5, 1, 0.5] } : { scale: 1, opacity: 0 }}
              transition={speaking ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 }}
            />
            {/* 면접 시작 전에는 늘(재생 중·확인 뒤에도) 원 둘레로 잔물결이 천천히 퍼진다 */}
            {!started &&
              [0, 1].map((i) => (
                <motion.span
                  key={i}
                  aria-hidden
                  className="pointer-events-none absolute size-24 rounded-full border-2 border-toss/40"
                  initial={{ scale: 1, opacity: 0 }}
                  animate={{ scale: 1.55, opacity: [0, 0.7, 0] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut', delay: i * 1.2 }}
                />
              ))}
            {/* 시작 전에는 원 자체가 스피커 테스트 버튼 (확인 뒤에도 다시 눌러 들어 볼 수 있다) */}
            <motion.button
              type="button"
              aria-label={speakerChecked ? '스피커 테스트 다시 듣기' : '스피커 테스트'}
              onClick={() => void testSpeaker()}
              disabled={started || playing}
              whileHover={started || playing ? undefined : { scale: 1.04 }}
              whileTap={started || playing ? undefined : { scale: 0.96 }}
              // 시작 전: 테두리 없이 옅은 파랑 바탕 (아래 파란 시작 버튼과 한 묶음). 시작 뒤: 흰 바탕 + 테두리로 말하는 중/답변 차례를 구분
              className={`relative grid place-items-center rounded-full border-2 transition-colors duration-300 disabled:cursor-default ${started ? 'size-32' : 'size-24'} ${started ? `bg-white ${speaking ? 'border-toss/30' : 'border-toss'}` : 'border-transparent bg-toss/10 enabled:hover:bg-toss/15'}`}
            >
              {started || playing ? (
                <Wave active={speaking || playing} />
              ) : (
                // 속이 찬 스피커(몸통은 채우고 소리 물결은 선으로)
                <svg viewBox="0 0 24 24" className="size-8 text-toss" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
                  <path d="M16 9a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10" />
                </svg>
              )}
            </motion.button>
          </div>
          {/* 질문을 읽는 동안은 비워 두고, 답변 차례에만 안내한다. 자리(min-h)는 남겨 문구가 나타날 때 원이 들썩이지 않게 */}
          {started && <p aria-live="polite" className="mt-6 min-h-6 text-center text-[15px] text-mute">{speaking ? '' : '이제 답변할 차례예요. 편하게 말해 주세요.'}</p>}

          {/* 원과 아래 버튼 사이 32px (시작 전에는 원 둘레 잔물결이 버튼에 닿지 않게) */}
          <div className="mt-8 min-h-11">
            {started ? (
              speaking ? null : (
                <motion.button
                  type="button"
                  onClick={next}
                  aria-keyshortcuts="Space"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  // '면접 시작'과 같은 알약 모양 (높이·글자·그림자·누름 효과). 오른쪽은 화살표 대신 Space 표시
                  className="flex h-11 items-center gap-2 rounded-full bg-toss pr-4 pl-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(49,130,246,0.6)] transition-[background-color,scale] hover:bg-toss-hover active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  {last ? '면접 마치기' : '답변 완료'}
                  <kbd aria-hidden="true" className="hidden rounded-full bg-white/20 px-2 py-0.5 font-sans text-[11px] leading-none font-medium md:inline">Space</kbd>
                </motion.button>
              )
            ) : (
              speakerChecked ? (
                // 스피커 확인이 끝나면 그 자리에 알약 버튼(면접 시작 →)이 나타난다.
                // 등장 효과는 바깥 겹에: 버튼에 걸면 투명도 1이 비활성 표시(disabled:opacity-30)를 덮어쓴다
                <motion.div className="flex flex-col items-center" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                  <button
                    type="button"
                    onClick={start}
                    disabled={!ready}
                    className="group flex h-11 items-center gap-1.5 rounded-full bg-toss pr-5 pl-6 text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(49,130,246,0.6)] transition-[background-color,scale,box-shadow] hover:bg-toss-hover enabled:active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:shadow-none"
                  >
                    면접 시작
                    <svg viewBox="0 0 24 24" className="size-4 transition-transform duration-200 group-enabled:group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M5 12h14m-5-6 6 6-6 6" />
                    </svg>
                  </button>
                </motion.div>
              ) : (
                <p className="flex h-11 items-center text-[14px] text-mute">{playing ? '소리가 들리면 준비 완료예요.' : '스피커를 눌러 소리가 들리는지 확인해 주세요.'}</p>
              )
            )}
          </div>
          {!started && deviceError && <p role="alert" className="mt-3 text-center text-[13px] text-mute">{deviceError}</p>}
          {!started && !deviceError && <span aria-live="polite" className="sr-only">{playing ? '테스트음 재생 중' : speakerChecked && !micReady ? '마이크에 대고 말해 보세요.' : ''}</span>}
          {!started && speakerChecked && blocked && micStatus !== 'unsupported' && (
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-2 text-[14px] font-medium text-paper underline underline-offset-4">
              다시 시도
            </button>
          )}
        </div>
      </main>

      {/* 오른쪽 아래: 내 카메라 (작게) */}
      <div className="absolute right-6 bottom-24 aspect-[4/3] w-[clamp(140px,18vw,260px)] overflow-hidden rounded-2xl bg-toss/[0.04] shadow-card max-md:right-4 max-md:bottom-[88px] max-md:w-28">
        <video ref={video} autoPlay playsInline muted className={`h-full w-full -scale-x-100 object-cover ${cam && camOn ? '' : 'hidden'}`} />
        {!(cam && camOn) && (
          <div className="grid h-full place-items-center px-3 text-center text-[12px] text-mute">
            {camStatus === 'loading' ? '카메라를 켜는 중…' : !cam ? (camStatus === 'denied' ? '카메라 권한이 꺼져 있어요' : '카메라 없음') : '카메라 꺼짐'}
          </div>
        )}
        <span className="absolute bottom-2 left-2 rounded bg-black/40 px-1.5 py-0.5 text-[11px] text-white">나</span>
      </div>

      <footer aria-label="면접 기기 조작" className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-1.5 px-2 sm:gap-2 sm:px-4">
        <DevicePill icon={MIC_ICON} off={!micOn} label="마이크" devices={mics} value={deviceOf(mic)} onPick={(id) => switchDevice('mic', id)} onToggle={toggleMic}>
          {meterBars(meter)}
        </DevicePill>
        <DevicePill icon={CAM_ICON} off={!camOn || !cam} label="카메라" devices={cams} value={deviceOf(cam)} onPick={(id) => switchDevice('cam', id)} onToggle={toggleCam} />
        <button
          type="button"
          onClick={() => setConfirmingLeave(true)}
          aria-label="면접 나가기"
          title="면접 나가기"
          className="ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#f04452] text-white transition-colors hover:bg-[#e03a48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e03a48]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path d="M12 9c-2.6 0-5.1.5-7.3 1.6-.8.4-1.2 1.2-1.1 2.1l.3 1.8c.1.7.8 1.2 1.5 1.1l2.9-.5c.6-.1 1.1-.6 1.2-1.2l.2-1.5c1.5-.4 3.1-.4 4.6 0l.2 1.5c.1.6.6 1.1 1.2 1.2l2.9.5c.7.1 1.4-.4 1.5-1.1l.3-1.8c.1-.9-.3-1.7-1.1-2.1C17.1 9.5 14.6 9 12 9Z" />
          </svg>
        </button>
      </footer>

      {/* 종료 확인: 면접 중이면 진행 상황과 나가면 생기는 일을, 시작 전이면 짧게 안내한다. 닫기(X) 없이 버튼 두 개로만 */}
      <BottomSheet open={confirmingLeave} title={started ? '면접을 끝낼까요?' : '면접을 그만둘까요?'} compact hideClose onClose={() => setConfirmingLeave(false)}>
        {started ? (
          // 남은 질문 수 + 나가면 생기는 일 세 가지 (기록 · 횟수 · 이어 하기). index = 답변 완료한 질문 수
          // TODO: 화상 면접 저장·횟수 기능은 아직 서버에 없다. 붙일 때 이 안내와 실제 동작을 맞춘다 (답 0개면 기록 없음, 횟수는 시작 때 차감)
          <>
            <p className="text-[14px] text-sub">{questions.length - index > 1 ? `질문이 ${questions.length - index}개 남았어요.` : '마지막 질문만 남았어요.'}</p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13px] text-mute">
              {[
                index > 0 ? `지금까지 답한 ${index}개는 기록에 남아요.` : '아직 답한 질문이 없어 기록은 남지 않아요.',
                '사용한 면접 횟수는 돌아오지 않아요.',
                '이 면접은 이어서 할 수 없어요.',
              ].map((text) => (
                <li key={text} className="flex items-center gap-2.5">
                  <span aria-hidden className="size-1 shrink-0 rounded-full bg-dim" />
                  {text}
                </li>
              ))}
            </ul>
          </>
        ) : (
          // 면접 횟수는 '면접 시작'을 눌러야 차감된다 (기기 확인 단계는 차감 없음)
          <p className="text-[14px] text-sub">기기 확인은 다음에 다시 해요. 횟수는 차감되지 않아요.</p>
        )}
        {/* 왼쪽 = 나가기(회색), 오른쪽 = 권하는 계속하기(파랑). 토스 확인 창 배치 */}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={leave}
            className="h-11 rounded-xl bg-tint/[0.05] text-[15px] font-semibold text-sub outline-none transition-[background-color,scale] hover:bg-tint/[0.08] focus-visible:ring-2 focus-visible:ring-toss/40 active:scale-[0.98]"
          >
            {started ? '종료하기' : '나가기'}
          </button>
          <button
            type="button"
            autoFocus // 실수로 Enter를 눌러도 끝나지 않게, 처음 포커스는 '계속하기'
            onClick={() => setConfirmingLeave(false)}
            className="h-11 rounded-xl bg-toss text-[15px] font-semibold text-white outline-none transition-[background-color,scale] hover:bg-toss-hover focus-visible:ring-2 focus-visible:ring-toss/40 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            계속하기
          </button>
        </div>
      </BottomSheet>
    </ThemeRoot>
  )
}

const TOOLBAR_BUTTON = 'flex h-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[11px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-toss sm:flex-row sm:gap-2 sm:text-[13px]'
const CAM_ICON = 'M3 7.5A1.5 1.5 0 0 1 4.5 6h9A1.5 1.5 0 0 1 15 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 16.5v-9Z M15 10.5l6-3.5v10l-6-3.5'
const MIC_ICON = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z M19 11a7 7 0 0 1-14 0M12 18v3'

function PillIcon({ d, off }: { d: string; off?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[18px] w-[18px] shrink-0 ${off ? 'text-[#f04452]' : ''}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

/** 장치 토글과 장치 선택 메뉴는 각각 조작할 수 있다. */
function DevicePill({
  icon,
  off,
  label,
  devices,
  value,
  onPick,
  onToggle,
  children,
}: {
  icon: string
  off: boolean
  label: string
  devices: MediaDeviceInfo[]
  value: string
  onPick: (id: string) => void
  onToggle: () => void
  children?: ReactNode
}) {
  return (
    <div className="flex h-11 shrink-0 items-center rounded-full bg-toss/[0.04] text-sub">
      <button
        type="button"
        onClick={onToggle}
        aria-label={off ? `${label} 켜기` : `${label} 끄기`}
        title={off ? `${label} 켜기` : `${label} 끄기`}
        className={`${TOOLBAR_BUTTON} rounded-lg pr-1 pl-3 hover:text-toss focus-visible:outline-offset-[-3px]`}
      >
        <PillIcon d={icon} off={off} />
        <span>{label}</span>
        {children && <span className="hidden sm:inline-flex">{children}</span>}
      </button>
      <label className="relative grid h-full w-7 shrink-0 place-items-center transition-colors hover:text-paper has-[:focus-visible]:text-paper">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
        <select
          aria-label={`${label} 장치 선택`}
          value={value}
          onChange={(event) => onPick(event.currentTarget.value)}
          disabled={devices.length === 0}
          className="absolute inset-y-0 right-0 w-max min-w-48 max-w-[calc(100vw-2rem)] cursor-pointer text-[12px] font-normal whitespace-nowrap opacity-0 [clip-path:inset(0_0_0_calc(100%_-_1.75rem))] disabled:cursor-default"
        >
          {!devices.some((device) => device.deviceId === value) && <option value="" disabled>장치 선택</option>}
          {devices.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId} className="checked:bg-ink-2 checked:text-paper">{device.label || `${label} ${index + 1}`}</option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Wave({ active }: { active: boolean }) {
  return (
    <div className="flex h-9 items-center gap-[6px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[7px] rounded-full bg-toss"
          animate={active ? { height: [10, i === 1 ? 34 : 20, 10] } : { height: i === 1 ? 26 : 10 }}
          transition={active ? { duration: 0.7 + i * 0.12, repeat: Infinity, ease: 'easeInOut', delay: i * 0.1 } : { duration: 0.4 }}
        />
      ))}
    </div>
  )
}

/** 마이크·카메라를 켜고 끌 때 짧은 '띠링': 켜면 올라가는 두 음, 끄면 내려가는 두 음 */
function playToggle(on: boolean) {
  const ctx = new AudioContext()
  const notes = on ? [880, 1320] : [1320, 880]
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime + i * 0.09
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.12, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.2)
  })
  window.setTimeout(() => void ctx.close(), 500)
}

/** 두 음의 재생이 끝나면 스피커 확인을 완료한다. */
async function playChime(context: AudioContext) {
  await context.resume()
  await new Promise<void>((resolve) => {
    const start = context.currentTime
    const notes = [660, 880]
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const time = start + index * 0.22

      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(0.25, time + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5)
      oscillator.connect(gain).connect(context.destination)
      if (index === notes.length - 1) oscillator.onended = () => resolve()
      oscillator.start(time)
      oscillator.stop(time + 0.5)
    })
  })
}
