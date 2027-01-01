import { motion } from 'motion/react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ThemeRoot } from '../components/AppShell'
import { ReportPage } from './InterviewReport'
import { BottomSheet } from '../components/BottomSheet'
import { findSet } from '../data/interviewSets'
import { confirmClose, rememberClose, type PendingClose } from '../lib/pendingVideoClose'
import { ApiError, useMember } from '../lib/api'
import { startAnswerRecording, type AnswerFiles, type AnswerRecording } from '../lib/answerRecorder'
import { issueUploadUrls, startVideoInterview, submitVideoAnswer, uploadFile, type VideoQuestion } from '../lib/videoApi'

type Status = 'loading' | 'ok' | 'denied' | 'none' | 'unsupported'

const stop = (s: MediaStream | null | undefined) => s?.getTracks().forEach((t) => t.stop())

/** 권한 거부 / 기기 없음 / 기타를 구분 */
function statusOf(e: unknown): Status {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  return 'none'
}

/**
 * 카메라 요청 조건: 기기마다 다른 기본값 대신 16:9 · 1280×720으로 (나중에 녹화·다시 보기 화질을 맞추기 위해).
 * ideal만 주면 맥북 카메라가 640×480(4:3)으로 열려서 min을 함께 건다. 720p를 못 내는 카메라는 openCam이 조건 없이 다시 연다
 */
const VIDEO: MediaTrackConstraints = { width: { min: 1280, ideal: 1280 }, height: { min: 720, ideal: 720 }, aspectRatio: { ideal: 16 / 9 } }
/** 720p 조건으로 열고, 카메라가 못 맞추면(OverconstrainedError) 조건 없이 다시 연다 */
const openCam = (extra: MediaTrackConstraints = {}) =>
  navigator.mediaDevices
    .getUserMedia({ video: { ...VIDEO, ...extra } })
    .catch((e: unknown) => (e instanceof DOMException && e.name === 'OverconstrainedError' ? navigator.mediaDevices.getUserMedia({ video: extra }) : Promise.reject(e)))

/** 작은 소리 막대 칸 수 */
const BARS = 5

/**
 * 화상 면접 2단계 · 면접실 (메인 파랑 은은한 배경): 기기 확인과 면접을 한 화면에서.
 * 가운데 AI 면접관 원 + 상태 문구, 오른쪽 위 내 카메라(작게), 아래 가운데 흰 카드.
 * 카드: 시작 전 = 안내 + 마이크·카메라 알약(장치 이름 ▾), 시작 뒤 = Q n/N + 질문. 맨 아래 줄 = 나가기 · 주 버튼(면접 시작 / 답변 완료) · 빈칸.
 * 면접 시작을 누르면 전체 화면으로 바꾼다(브라우저가 막으면 그냥 진행). 끝나거나 나가면 전체 화면을 푼다.
 * 마이크에서 소리가 잡혀야 시작할 수 있다. 카메라는 없어도 진행 가능하다.
 * 면접 시작을 누르면 서버에서 질문 5개(+ 미리 만든 음성)를 받고, 질문마다 음성을 재생한다.
 * 답변하기를 누르면 음성·영상을 녹화하고, 다음 질문을 누르면 두 파일을 S3에 올린 뒤 답변을 제출한다.
 * 마지막 질문이나 종료하기는 면접 종료 API를 부르고, 답변이 있으면 리포트 화면으로 간다.
 */

export default function InterviewRoom() {
  const memberId = useMember()?.memberId
  const { state } = useLocation()
  if (memberId && state?.closeMember === memberId && state?.pendingClose) {
    return <ReportPage key={memberId} initialClose={state.pendingClose} />
  }
  return memberId ? <LiveInterview key={memberId} memberId={memberId} /> : null
}

function LiveInterview({ memberId }: { memberId: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // TODO: ?mode=portfolio(포트폴리오 맞춤 질문)는 서버가 없어 1세트로 대신한다
  const { setNo } = findSet(params.get('set'))
  // 면접 시작 API로 받은 질문(seq 순) · 세션 id (답변 제출·종료 API에서 쓴다)
  const [items, setItems] = useState<VideoQuestion[]>([])
  const [session, setSession] = useState<{ id: string; assignedDate: string } | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const questions = items.map((q) => q.question)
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
  // 질문 음성이 재생되는 동안 (이때는 답변하기를 누를 수 없다)
  const [speaking, setSpeaking] = useState(false)
  // 답변하기를 누른 시각 (null = 아직 답변 전). 답변 중일 때만 다음 질문으로 넘어갈 수 있다
  const [answerStart, setAnswerStart] = useState<number | null>(null)
  // 답변 녹화 · 저장(업로드+제출) 상태. 저장에 실패하면 녹화 파일을 들고 있다가 다시 시도할 때 그대로 올린다
  const recording = useRef<AnswerRecording | null>(null)
  const pendingFiles = useRef<AnswerFiles | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [submitted, setSubmitted] = useState(0)
  // 진행 중인 저장 작업. 저장 중에 종료하기를 누르면 이 작업이 끝난 뒤 종료해, 방금 답한 답변이 빠지지 않게 한다
  const saveTask = useRef<Promise<void> | null>(null)
  const finishing = useRef(false)
  const answerState = useRef<PendingClose['answerState']>('none')
  const [closingSession, setClosingSession] = useState(false)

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
        // 영상·소리를 한 번에 요청하면 권한 창이 한 번만 뜬다. 실패하면(조건 불일치 포함) 아래에서 하나씩 다시
        const both = await md.getUserMedia({ video: VIDEO, audio: true })
        keep('cam', new MediaStream(both.getVideoTracks()), 'ok')
        keep('mic', new MediaStream(both.getAudioTracks()), 'ok')
      } catch {
        if (controller.signal.aborted) return
        const [v, a] = await Promise.allSettled([openCam(), md.getUserMedia({ audio: true })])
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
    if (!started || closingSession) return
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [started, closingSession])

  const switchDevice = useCallback(async (kind: 'cam' | 'mic', deviceId: string) => {
    const requested = ++deviceRequest.current[kind]
    try {
      const s = kind === 'cam' ? await openCam({ deviceId: { exact: deviceId } }) : await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } })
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

  // 면접 시작: 이때 서버에 면접을 만들고(하루 횟수 1회 차감) 질문을 받는다. 요청 중에는 버튼을 막아 두 번 불리지 않게
  const start = async () => {
    if (!ready || starting) return
    // 버튼을 누른 순간에만 전체 화면 요청이 허용된다. 거절되거나 지원하지 않으면 그냥 진행
    document.documentElement.requestFullscreen?.().catch(() => {})
    setStarting(true)
    setStartError('')
    try {
      const r = await startVideoInterview(setNo)
      setSession({ id: r.sessionId, assignedDate: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format() })
      setItems(r.questions)
      setStarted(true)
    } catch (e) {
      exitFullscreen()
      setStartError(e instanceof ApiError ? e.message : '면접을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
    } finally {
      setStarting(false)
    }
  }
  const exitFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }
  // 최초 종료 시에만 진행 중인 답변 저장을 기다리고 녹화와 장치를 정리한다.
  const finish = async () => {
    if (finishing.current || !session) return
    finishing.current = true
    setClosingSession(true)
    await saveTask.current
    recording.current?.cancel()
    recording.current = null
    deviceRequest.current.cam += 1
    deviceRequest.current.mic += 1
    stop(live.current.cam)
    stop(live.current.mic)
    live.current = { cam: null, mic: null }
    setCam(null)
    setMic(null)
    exitFullscreen()
    // 요청 직후 탭이 닫히거나 응답이 유실돼도 리포트 목록에서 복구한다.
    const pendingClose = { ...session, setNo, answerState: answerState.current }
    rememberClose(memberId, pendingClose)
    try {
      const status = await confirmClose(memberId, session.id)
      if (status === 'NONE') return navigate('/app/interview/new', { replace: true })
      return navigate('/app/interview/report', { replace: true, state: { closed: true, sessionId: session.id } })
    } catch {
      // 면접 URL을 유지하고 새로고침 시 장치를 다시 켜지 않는다.
      return navigate(location.pathname + location.search, { replace: true, state: { closeMember: memberId, pendingClose } })
    }
  }
  const leave = () => {
    if (started) return void finish()
    exitFullscreen()
    navigate('/app/interview/new')
  }
  // 답변하기: 질문 음성이 끝난 뒤 녹화를 시작한다
  const answer = () => {
    if (!live.current.mic) return setSaveError('마이크가 꺼져 있어 답변을 녹화할 수 없어요.')
    try {
      recording.current = startAnswerRecording(live.current.mic, live.current.cam)
      setSaveError('')
      setAnswerStart(seconds)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '답변을 녹화하지 못했어요.')
    }
  }
  const last = index === questions.length - 1
  // 다음 질문(마지막은 면접 마치기): 녹화를 멈추고 두 파일을 올린 뒤 제출한다. 실패하면 이 질문에 머물러 다시 시도할 수 있다
  const next = async () => {
    if (!started || saving || finishing.current || !session) return
    const task = save(session.id)
    saveTask.current = task
    await task
    saveTask.current = null
  }
  const save = async (id: string) => {
    answerState.current = 'unknown'
    setSaving(true)
    setSaveError('')
    try {
      if (!pendingFiles.current) {
        // 녹화가 없으면(녹화 오류 등) 이 질문을 처음부터 다시 답하게 한다
        if (!recording.current) {
          setAnswerStart(null)
          return setSaveError('녹화된 답변이 없어요. 답변하기를 눌러 다시 말해 주세요.')
        }
        pendingFiles.current = await recording.current.stop()
        recording.current = null
      }
      const files = pendingFiles.current
      const seq = items[index].seq
      const urls = await issueUploadUrls(id, seq, files.audio.type, files.video.type)
      await Promise.all([uploadFile(urls.audioUrl, files.audio.blob, files.audio.type), uploadFile(urls.videoUrl, files.video.blob, files.video.type)])
      await submitVideoAnswer(id, seq)
      pendingFiles.current = null
      answerState.current = 'saved'
      setSubmitted((count) => count + 1)
      // 종료하기를 눌러 기다리는 중이면 다음 질문으로 넘기지 않는다 (종료는 finish가 이어서 한다)
      if (finishing.current) return
      if (last) return void finish()
      setIndex(index + 1)
      setAnswerStart(null)
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : '답변을 저장하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setSaving(false)
    }
  }

  // 질문마다 미리 만든 음성을 재생한다. 끝나거나 재생하지 못하면 바로 답변할 수 있게
  const audioUrl = started && !closingSession ? items[index]?.audioUrl : undefined
  useEffect(() => {
    if (!audioUrl) return
    const audio = new Audio(audioUrl)
    const begin = () => setSpeaking(true)
    const done = () => setSpeaking(false)
    audio.addEventListener('play', begin)
    audio.addEventListener('ended', done)
    audio.addEventListener('error', done)
    audio.play().catch(done)
    return () => {
      audio.removeEventListener('play', begin)
      audio.removeEventListener('ended', done)
      audio.removeEventListener('error', done)
      audio.pause()
      setSpeaking(false)
    }
  }, [audioUrl])
  const answering = answerStart !== null
  const answerSec = answering ? seconds - answerStart : 0
  const closing = answering && answerSec >= ANSWER_WARN_SEC
  // 답변 시간 제한: 다 되면 다음 질문을 누른 것처럼 저장한다. 저장에 실패했으면 다시 시도는 사용자가 누른다
  useEffect(() => {
    if (answering && answerSec >= ANSWER_LIMIT_SEC && !saving && !saveError) void next()
  })

  // 스페이스 키로도 다음 질문으로 (답변 중일 때만. 버튼에 포커스가 있으면 버튼 자체 동작에 맡긴다)
  useEffect(() => {
    if (!started || !answering || closingSession || confirmingLeave) return // 종료 확인 창이 떠 있으면 Space로 넘기지 않는다
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || (e.target as HTMLElement).closest('button, input, textarea, select')) return
      e.preventDefault()
      void next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 작은 소리 막대: 소리 크기만큼 칸이 찬다
  const meterBars = (ref: typeof meter) => (
    <span ref={ref} className="flex h-3 items-end gap-[2px]" aria-hidden>
      {Array.from({ length: BARS }, (_, i) => (
        <span key={i} data-on="false" style={{ height: `${40 + i * 15}%` }} className="w-[3px] rounded-full bg-white/20 transition-colors duration-75 data-[on=true]:bg-white" />
      ))}
    </span>
  )

  const micMessages: Partial<Record<Status, string>> = {
    unsupported: '이 브라우저에서는 마이크를 쓸 수 없어요.',
    none: '마이크를 연결한 뒤 다시 시도해 주세요.',
    denied: '브라우저에서 마이크 권한을 허용해 주세요.',
  }
  const deviceError = speakerError || (speakerChecked ? micMessages[micStatus] : undefined)

  if (closingSession) {
    return <ThemeRoot className="grid min-h-svh place-items-center text-paper">
      <p role="status">{saving ? '답변을 저장하고 있어요.' : '면접 종료를 확인하고 있어요.'}</p>
    </ThemeRoot>
  }

  return (
    <ThemeRoot className="relative flex h-svh flex-col overflow-hidden bg-[radial-gradient(ellipse_60%_55%_at_50%_48%,#dceaff,#f3f8ff_62%,#fbfdff)] text-soft">
      {/* 오른쪽 위: 내 카메라. 16:9 (녹화와 같은 비율), 너비는 화면의 22% (160~400px), 높이는 화면의 30%를 넘지 않게 */}
      <div className="absolute top-6 right-6 z-10 aspect-video w-[min(clamp(160px,22vw,400px),53.3vh)] overflow-hidden rounded-2xl bg-toss/[0.06] shadow-card max-md:top-4 max-md:right-4 max-md:w-40">
        <video ref={video} autoPlay playsInline muted className={`h-full w-full -scale-x-100 object-cover ${cam && camOn ? '' : 'hidden'}`} />
        {!(cam && camOn) && (
          <div className="grid h-full place-items-center px-3 text-center text-[12px] text-mute">
            {camStatus === 'loading' ? '카메라를 켜는 중…' : !cam ? (camStatus === 'denied' ? '카메라 권한이 꺼져 있어요' : '카메라 없음') : '카메라 꺼짐'}
          </div>
        )}
        <span className="absolute bottom-2 left-2 rounded bg-black/40 px-1.5 py-0.5 text-[11px] text-white">나</span>
      </div>

      {/* 시작 전에는 스피커 중심을 화면 중앙에 맞추고, 높이가 부족하면 카드 위에 여백을 남긴다. */}
      <main className={`flex min-h-0 flex-1 items-end justify-center px-6 ${started ? 'pb-[174px] max-md:pb-16' : 'mb-auto max-h-[calc(50svh+5rem)] pb-6'}`}>
        <div className="flex flex-col items-center">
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
              // 시작 전: 테두리 없이 옅은 파랑 바탕. 시작 뒤: 흰 바탕 + 테두리로 말하는 중/답변 차례를 구분
              className={`relative grid place-items-center rounded-full border-2 transition-colors duration-300 disabled:cursor-default ${started ? 'size-32' : 'size-24'} ${started ? `bg-white ${speaking ? 'border-toss/30' : 'border-toss'}` : 'border-transparent bg-white/70 enabled:hover:bg-white'}`}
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
          {started && <p aria-live="polite" className="mt-6 min-h-6 translate-y-2 text-center text-[14px] text-mute">{saveError ? saveError : speaking ? '' : answering ? '3분 안에 편하게 답하고, 다 말했으면 다음 질문을 눌러 주세요.' : '답변하기를 누르고 말해 주세요.'}</p>}
        </div>
      </main>

      {/* 아래 가운데: 흰 카드. 시작 전 = 안내 + 기기 확인, 시작 뒤 = 질문. 맨 아래 줄 = 나가기(왼쪽) · 주 버튼(가운데) · 빈칸(오른쪽) */}
      <section aria-live="polite" className="relative z-10 mx-auto mb-6 w-[min(720px,calc(100vw-32px))] shrink-0 rounded-3xl bg-card px-6 pt-6 pb-3.5 shadow-card max-md:mb-4 max-md:px-4">
        {/* 카드 높이는 모든 단계에서 같게: 내용 칸 높이를 고정한다 */}
        <div className="relative flex h-[120px] flex-col items-center justify-center pt-1 text-center">
          {started ? (
            // 질문 칩은 카드 맨 위에 따로, 질문은 내용 칸 가운데
            <>
              <span className="absolute top-1.5 rounded-full border border-line px-3 py-1 text-[12px] font-semibold text-paper tabular-nums">
                Q {index + 1}/{questions.length}
              </span>
              <motion.p
                key={index}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-[30px] max-w-[560px] text-[17px] leading-[1.6] font-semibold tracking-[-0.02em] break-keep text-paper"
              >
                {questions[index]}
              </motion.p>
            </>
          ) : (
            // 시작 전: 할 일 한 줄 + 기기(마이크·카메라) 확인
            <>
              <p className="text-[17px] leading-[1.6] font-semibold tracking-[-0.02em] text-paper">기기를 확인해 주세요</p>
              <p className="mt-1.5 text-[13px] break-keep text-mute">스피커를 눌러 소리를 듣고, 마이크에 한마디 해 보세요.</p>
              {startError ? (
                <p role="alert" className="mt-3 text-[13px] text-[#f04452]">{startError}</p>
              ) : (
                deviceError && <p role="alert" className="mt-3 text-[13px] text-mute">{deviceError}</p>
              )}
              {!deviceError && <span aria-live="polite" className="sr-only">{playing ? '테스트음 재생 중' : speakerChecked && !micReady ? '마이크에 대고 말해 보세요.' : ''}</span>}
              {speakerChecked && blocked && micStatus !== 'unsupported' && (
                <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-2 text-[14px] font-medium text-paper underline underline-offset-4">
                  다시 시도
                </button>
              )}
            </>
          )}
        </div>

        <div className="mt-[26px] grid grid-cols-[1fr_auto_1fr] items-center gap-3 max-sm:gap-1.5">
          <button
            type="button"
            onClick={() => setConfirmingLeave(true)}
            className="-ml-2 h-11 justify-self-start rounded-full px-2 text-[13px] font-medium text-sub transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-toss"
          >
            나가기
          </button>
          <div className="flex min-h-11 items-center justify-center">
            {started ? (
              answering ? (
                // 답변 중: 누를 수 없는 상태 표시 (끝내기는 다음 질문 하나로)
                <span role="status" className="flex h-10 items-center gap-2 rounded-full bg-[#191F28] pr-4 pl-3.5 text-[13px] font-semibold text-white">
                  <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-[#f04452] motion-reduce:animate-none" />
                  답변 중
                  <span className={`font-medium tabular-nums ${closing ? 'text-[#ff9b9b]' : 'text-white/60'}`}>{Math.floor(answerSec / 60)}:{String(answerSec % 60).padStart(2, '0')}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={answer}
                  disabled={speaking}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#191F28] pr-4 pl-3.5 text-[13px] font-semibold whitespace-nowrap text-white transition-[background-color,scale] enabled:hover:bg-[#333D4B] enabled:active:scale-[0.97] motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-25"
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={MIC_ICON} />
                  </svg>
                  답변하기
                </button>
              )
            ) : (
              // 시작 전: 가운데에 마이크·카메라 알약
              <div className="flex items-center gap-2 max-sm:gap-1">
                <DevicePill icon={MIC_ICON} off={!micOn} label="마이크" devices={mics} value={deviceOf(mic)} onPick={(id) => switchDevice('mic', id)} onToggle={toggleMic}>
                  {meterBars(meter)}
                </DevicePill>
                <DevicePill icon={CAM_ICON} off={!camOn || !cam} label="카메라" devices={cams} value={deviceOf(cam)} onPick={(id) => switchDevice('cam', id)} onToggle={toggleCam} />
              </div>
            )}
          </div>
          {/* 오른쪽: 시작 전에는 면접 시작, 시작 뒤에는 빈칸 */}
          <div className="flex justify-end">
            {started && (
              // 다음 질문: 답변 중일 때만 켜진다 (Space로도). 마지막 질문은 면접 마치기
              <button
                type="button"
                onClick={() => void next()}
                disabled={!answering || saving}
                aria-keyshortcuts="Space"
                className="group -mr-2 flex h-11 items-center gap-1 rounded-full px-2 text-[13px] font-medium whitespace-nowrap text-sub transition-colors enabled:hover:text-paper disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? '저장하는 중…' : saveError && answering ? '다시 시도' : last ? '면접 마치기' : '다음 질문'}
                <svg viewBox="0 0 24 24" className="size-3.5 transition-transform duration-200 group-enabled:group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14m-5-6 6 6-6 6" />
                </svg>
              </button>
            )}
            {!started && (
              // 처음부터 자리에 두고, 스피커·마이크 확인이 끝나면(ready) 켜진다. 다음 질문과 같은 글자 버튼
              <button
                type="button"
                onClick={() => void start()}
                disabled={!ready || starting}
                className="group -mr-2 flex h-11 items-center gap-1 rounded-full px-2 text-[13px] font-medium whitespace-nowrap text-sub transition-colors enabled:hover:text-paper disabled:cursor-not-allowed disabled:opacity-40"
              >
                {starting ? '시작하는 중…' : '면접 시작'}
                <svg viewBox="0 0 24 24" className="size-3.5 transition-transform duration-200 group-enabled:group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14m-5-6 6 6-6 6" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 종료 확인: 면접 중이면 진행 상황과 나가면 생기는 일을, 시작 전이면 짧게 안내한다. 닫기(X) 없이 버튼 두 개로만 */}
      <BottomSheet open={confirmingLeave} title={started ? '면접을 끝낼까요?' : '면접을 그만둘까요?'} compact hideClose onClose={() => setConfirmingLeave(false)}>
        {started ? (
          // 남은 질문 수 + 나가면 생기는 일 세 가지 (기록 · 횟수 · 이어 하기). index = 답변 완료한 질문 수
          // 서버 동작과 같다: 답 0개면 리포트 없음, 횟수는 시작 때 차감, 종료한 면접에는 답변을 더 낼 수 없다
          <>
            <p className="text-[14px] text-sub">{questions.length - index > 1 ? `질문이 ${questions.length - index}개 남았어요.` : '마지막 질문만 남았어요.'}</p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13px] text-mute">
              {[
                submitted > 0 ? `지금까지 답한 ${submitted}개로 리포트를 만들어요.` : '아직 답한 질문이 없어 기록은 남지 않아요.',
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

// 답변 한 개의 최대 길이와, 마무리 안내를 시작하는 시점(초). 실측 답변은 1분 안팎이고, 3분이면 영상이 약 23MB다
const ANSWER_LIMIT_SEC = 180
const ANSWER_WARN_SEC = 150
const TOOLBAR_BUTTON = 'flex h-full shrink-0 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-toss sm:flex-row sm:gap-2 sm:text-[13px]'
const CAM_ICON = 'M3 7.5A1.5 1.5 0 0 1 4.5 6h9A1.5 1.5 0 0 1 15 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 16.5v-9Z M15 10.5l6-3.5v10l-6-3.5'
const MIC_ICON = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z M19 11a7 7 0 0 1-14 0M12 18v3'

function PillIcon({ d, off }: { d: string; off?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[18px] w-[18px] shrink-0 ${off ? 'text-[#ff6b77]' : ''}`}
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
    <div className="flex h-10 shrink-0 items-center rounded-full bg-[#191F28] text-white/85">
      <button
        type="button"
        onClick={onToggle}
        aria-label={off ? `${label} 켜기` : `${label} 끄기`}
        title={off ? `${label} 켜기` : `${label} 끄기`}
        className={`${TOOLBAR_BUTTON} rounded-lg pr-1 pl-3 hover:text-white focus-visible:outline-offset-[-3px]`}
      >
        <PillIcon d={icon} off={off} />
        <span>{label}</span>
        {children && <span className="hidden sm:inline-flex">{children}</span>}
      </button>
      <label className="relative grid h-full w-7 shrink-0 place-items-center pr-1 text-white/60 transition-colors hover:text-white has-[:focus-visible]:text-white">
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
