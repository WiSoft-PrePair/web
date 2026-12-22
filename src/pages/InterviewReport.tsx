import { selectReportAnswer } from '../lib/reportAnswer'
// 화상 면접 결과(리포트) 화면. 왼쪽 사이드바(지난 화상 면접 목록, 목록 API) + 오른쪽 리포트(리포트 API).
// 종합평가 → 전달력 평가(영상·음성 분석) → 질의응답 평가(답변 전반).
// 답변 영상 재생은 아직 연결 전이다.
import { animate, motion, type MotionValue, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { AppHeader, Panel, ThemeRoot } from '../components/AppShell'
import { InterviewEmptyState } from '../components/InterviewEmptyState'
import InterviewPreparation from '../components/InterviewPreparation'
import { SidebarIcon } from '../components/SidebarIcon'
import { VideoTagFilter } from '../components/VideoTagFilter'
import { interviewSets } from '../data/interviewSets'
import { ApiError, useMember } from '../lib/api'
import { fetchVideoReport, fetchVideoSessions, type VideoReport, type VideoSessionItem } from '../lib/videoApi'
import { confirmClose, forgetClose, readPendingCloses, type PendingClose } from '../lib/pendingVideoClose'
import { mockReport, mockSessions } from '../data/videoReportScenarios'

const setName = (setNo: number) => interviewSets.find(set => set.setNo === setNo)?.name ?? `${setNo}세트`
/** 목록 날짜: 12.14 (월) */
const shortDate = (iso: string) => {
  const date = new Date(`${iso}T00:00:00`)
  return `${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')} (${date.toLocaleDateString('ko-KR', { weekday: 'short' })})`
}
type CloseFailure = Omit<VideoSessionItem, 'reportStatus'> & {
  retrying: boolean
  answerState: 'saved' | 'unknown' | 'none'
  onRetry: () => void
}
type ReportRow = VideoSessionItem | (CloseFailure & { reportStatus: 'CLOSE_FAILED' })
const isAnalyzing = (session: ReportRow) => session.reportStatus === 'PENDING' || session.reportStatus === 'GENERATING'
/** 분석 중인 면접이 있으면 이 간격으로 목록을 다시 받아 상태를 바꾼다. */
const LIST_REFRESH_MS = 10_000
function readReportSelection(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function rememberReportSelection(key: string, value: string) {
  try { sessionStorage.setItem(key, value) } catch { /* 저장이 막혀도 질문 선택은 유지한다. */ }
}

export default function InterviewReport() {
  const { search, key } = useLocation()
  const member = useMember()
  if (import.meta.env.DEV && new URLSearchParams(search).has('mock')) return <MockReport />
  return <ReportPage key={`${member?.memberId}:${key}`} />
}

function MockReport() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const [retrying, setRetrying] = useState(false)
  useEffect(() => {
    if (!retrying) return
    const timer = window.setTimeout(() => {
      setRetrying(false)
      navigate('?mock', { replace: true, state: { mockId: 'mock-pending' } })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [retrying, navigate])
  const preview = new URLSearchParams(search).get('mock') === 'close-failed'
  return <ReportPage mock key={search} showFailure={preview} closeFailure={{
    id: 'mock-close-failed', setNo: 1, assignedDate: '2026-12-17', question: '면접 종료 실패',
    retrying, answerState: 'saved', onRetry: () => {
      if (!preview) navigate('?mock=close-failed', { replace: true })
      setRetrying(true)
    },
  }} />
}

export function ReportPage({ initialClose, closeFailure, showFailure = true, mock = false }: { initialClose?: PendingClose; closeFailure?: CloseFailure; showFailure?: boolean; mock?: boolean }) {
  const loadSessions = mock ? mockSessions : fetchVideoSessions
  const loadReport = mock ? mockReport : fetchVideoReport
  const member = useMember()
  const selectionKey = `prepair:video-report:${member?.memberId ?? 'guest'}`
  const reduceMotion = useReducedMotion()
  const [collapsed, setCollapsed] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [tag, setTag] = useState('전체')
  const [sessions, setSessions] = useState<VideoSessionItem[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  useEffect(() => {
    loadSessions().then(setSessions, error => setListError(error instanceof ApiError ? error.message : '면접 목록을 불러오지 못했어요.'))
  }, [loadSessions])
  // 분석 중인 면접이 끝나면 목록에서 바로 완료로 바뀌도록 주기적으로 다시 받는다.
  const analyzing = sessions?.some(isAnalyzing) ?? false
  useEffect(() => {
    if (!analyzing || mock) return
    const timer = setInterval(() => { fetchVideoSessions().then(setSessions).catch(() => {}) }, LIST_REFRESH_MS)
    return () => clearInterval(timer)
  }, [analyzing, mock])
  const navigate = useNavigate()
  const memberId = mock ? undefined : member?.memberId
  const [pending, setPending] = useState(() => {
    const stored = memberId ? readPendingCloses(memberId) : []
    return initialClose ? [initialClose, ...stored.filter(item => item.id !== initialClose.id)] : stored
  })
  const [retryId, setRetryId] = useState<string | null>(null)
  const [retryError, setRetryError] = useState<string | null>(null)
  useEffect(() => {
    if (!memberId) return
    const sync = () => setPending(readPendingCloses(memberId))
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [memberId])
  // 응답만 유실된 경우에는 서버 목록이 종료 확인을 대신한다.
  useEffect(() => {
    if (!memberId || !sessions) return
    for (const item of pending) {
      if (sessions.some(s => s.id === item.id)) forgetClose(memberId, item.id)
    }
  }, [sessions, pending, memberId])

  const retry = async (id: string) => {
    if (!memberId || retryId) return
    setRetryId(id)
    setRetryError(null)
    try {
      const status = await confirmClose(memberId, id)
      if (status === 'NONE') return navigate('/app/interview/new', { replace: true })
      return navigate('/app/interview/report', { replace: true, state: { closed: true, sessionId: id } })
    } catch {
      setRetryError(id)
      setRetryId(null)
    }
  }
  const failures: CloseFailure[] = closeFailure ? [closeFailure] : pending
    .filter(item => !sessions?.some(s => s.id === item.id))
    .map(item => ({
      ...item, question: '면접 종료 재시도', retrying: retryId === item.id,
      onRetry: () => void retry(item.id),
    }))
  const rows: ReportRow[] = [
    ...failures.map(item => ({ ...item, reportStatus: 'CLOSE_FAILED' as const })),
    ...(sessions ?? []),
  ]
  const items = rows.map(item => ({ ...item, set: setName(item.setNo) }))
  const visibleSessions = items.filter(item => tag === '전체' || item.set === tag)
  const tagCounts = Object.fromEntries(items.map(item => [item.set, items.filter(other => other.set === item.set).length]))
  // 면접을 막 끝내고 왔으면(state.closed) 지난 선택 대신 목록 첫 항목(방금 끝낸 면접)을 연다.
  const state = useLocation().state as { closed?: boolean; sessionId?: string; mockId?: string } | null
  const [activeId, setActiveId] = useState(() => {
    if (initialClose) return initialClose.id
    if (closeFailure && showFailure) return closeFailure.id
    if (mock && state?.mockId) return state.mockId
    return state?.closed ? state.sessionId ?? null : readReportSelection(selectionKey)
  })
  const session = items.find(item => item.id === activeId) ?? (mock ? items.find(item => item.reportStatus !== 'CLOSE_FAILED') : items[0])
  // 고른 면접의 리포트. 완성(DONE)된 면접만 부르고, 선택이 바뀌면 이전 요청의 응답은 버린다.
  const [loaded, setLoaded] = useState<{ id: string; report?: VideoReport; error?: string } | null>(null)
  const sessionId = session?.id
  const reportReady = session?.reportStatus === 'DONE'
  useEffect(() => {
    if (!sessionId || !reportReady) return
    const request = new AbortController()
    loadReport(sessionId).then(
      report => { if (!request.signal.aborted) setLoaded({ id: sessionId, report }) },
      error => { if (!request.signal.aborted) setLoaded({ id: sessionId, error: error instanceof ApiError ? error.message : '리포트를 불러오지 못했어요.' }) },
    )
    return () => request.abort()
  }, [sessionId, reportReady, loadReport])
  const current = loaded?.id === sessionId ? loaded : null
  const report = current?.report
  const nickname = member?.nickname?.trim()
  const reportDate = session ? new Date(`${session.assignedDate}T00:00:00`).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) : ''

  return (
    <ThemeRoot className="min-h-svh text-soft">
      <AppHeader layout="inset" />
      <Panel>
        <button
          type="button"
          aria-label={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          title={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          aria-expanded={!collapsed}
          aria-controls="video-interview-sidebar"
          onClick={() => {
            setPreparing(false)
            setCollapsed((value) => !value)
          }}
          className={`z-[6] hidden h-8 w-8 place-items-center rounded-lg text-mute transition-[translate,color] duration-300 hover:text-paper focus-visible:outline-2 focus-visible:outline-toss motion-reduce:transition-none sm:grid ${collapsed ? 'absolute top-[24px] left-[calc(3.5rem-12px)] translate-x-[10px] xl:left-[calc(3.5rem-36px)]' : 'fixed top-[76px] left-14 translate-x-[132px] lg:translate-x-[196px]'}`}
        >
          <SidebarIcon />
        </button>
        <div className="px-[var(--gutter)] pt-10 pb-4 sm:px-0 sm:pt-0">
          {/* 왼쪽: 지난 화상 면접 목록 (화상 면접 시작 화면과 같은 사이드바) */}
          <aside
            id="video-interview-sidebar"
            aria-labelledby="video-interview-title"
            className={`flex flex-col sm:fixed sm:top-[52px] sm:bottom-3 sm:left-3 sm:z-[5] sm:w-[224px] lg:w-[288px] sm:rounded-[32px] sm:border-8 sm:border-r-0 sm:border-white sm:bg-[radial-gradient(420px_360px_at_0%_0%,#eaf3ff,transparent_75%),linear-gradient(150deg,#f8faff,#f8f5ff)] sm:px-3 sm:pt-4 sm:pb-1 sm:shadow-[0_10px_40px_-16px_rgba(79,76,254,0.18)] sm:transition-[translate,visibility] sm:duration-300 motion-reduce:transition-none ${collapsed ? 'sm:invisible sm:-translate-x-[calc(100%+12px)]' : ''}`}
          >
            <h1 id="video-interview-title" className="mb-1 flex min-h-8 items-center px-2 text-[17px] font-semibold tracking-tight text-paper">
              화상 면접
            </h1>
            <div className="mx-2 mt-2 border-b border-tint/10" aria-hidden />
            <VideoTagFilter active={tag} counts={tagCounts} onChange={next => {
              setTag(next)
              if (next !== '전체' && session?.set !== next) {
                const first = items.find(item => item.set === next)
                if (first) { setActiveId(first.id); rememberReportSelection(selectionKey, first.id) }
              }
            }} />
            <ul className={`mt-1.5 min-h-0 flex-1 overflow-y-auto ${failures.length ? 'max-sm:max-h-40 max-sm:flex-none' : ''}`}>
              {sessions && visibleSessions.length === 0 && <li className="px-2 py-6 text-center text-[12px] text-mute">조건에 맞는 면접 기록이 없어요.</li>}
              {visibleSessions.map((s) => {
                const on = s.id === session?.id
                const title = s.question
                const finished = s.reportStatus === 'DONE'
                const failed = s.reportStatus === 'FAILED' || s.reportStatus === 'CLOSE_FAILED'
                return (
                  <li key={s.id} className="group relative">
                    {on && <motion.span layoutId="video-active-row" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-0 rounded-xl bg-white/55 ring-1 ring-white/80" />}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(s.id)
                        if (!mock) rememberReportSelection(selectionKey, s.id)
                      }}
                      aria-current={on ? 'page' : undefined}
                      title={title}
                      className="relative flex w-full items-center gap-2 px-3 py-2.5 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[11.5px] text-mute tabular-nums">
                          <span role="img" aria-label={s.reportStatus === 'CLOSE_FAILED' ? '종료 실패' : finished ? '분석 완료' : failed ? '분석 실패' : '분석 중'} className={`grid size-3.5 shrink-0 place-items-center rounded-full ${finished ? 'bg-tint/10 text-sub' : failed ? 'bg-[#fdecec] text-[#e5484d]' : 'border border-dashed border-dim animate-[spin_2s_linear_infinite] motion-reduce:animate-none'}`}>
                            {failed && <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>}
                            {finished && <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
                          </span>
                          <span className="font-medium text-toss">{s.set}</span>
                          <time dateTime={s.assignedDate} className="ml-auto shrink-0 text-[10.5px]">{shortDate(s.assignedDate)}</time>
                        </span>
                        <span className={`mt-1.5 block truncate text-[12px] leading-[18px] transition-colors ${on ? 'font-semibold text-paper' : 'text-sub group-hover:text-paper'}`}>{title}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <InterviewPreparation open={preparing} onOpenChange={setPreparing} />
          </aside>

          {/* 오른쪽: 전체 지표 → 전체 피드백 → 영상 클립 */}
          <main className={`min-w-0 px-4 pb-16 sm:pt-10 sm:pr-5 lg:pr-8 sm:transition-[padding] sm:duration-300 motion-reduce:transition-none ${collapsed ? 'sm:pl-5 lg:pl-8' : 'sm:pl-[252px] lg:pl-[316px]'}`}>
            {!session ? (
              listError ? <ReportNotice text={listError} /> : sessions ? <InterviewEmptyState kind="video" /> : null
            ) : (
            <motion.div key={session.id} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="w-full min-w-0">
              <header className="pt-3 pb-5 sm:pt-4">
                <div aria-hidden="true" className="h-[10px]" />
                <h1 className="translate-y-[2px] text-[clamp(24px,2.5vw,34px)] leading-[1.35] font-bold tracking-[-0.03em] break-words text-paper">{nickname ? `${nickname}님의 면접 리포트` : '나의 면접 리포트'}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-0.5 text-[12px] leading-5 font-normal tracking-[-0.01em] text-[#6f7a85]">
                  <span className="rounded-[7px] border border-[#edf0f5] bg-[linear-gradient(115deg,#edf5ff_0%,#f2efff_100%)] px-2 py-0.5 text-[11px] font-medium text-[#3182f6]">{session.set}</span>
                  <time dateTime={session.assignedDate}>{reportDate}</time>
                </div>
              </header>
              {session.reportStatus === 'CLOSE_FAILED' && <CloseFailureNotice {...session} failedAgain={retryError === session.id} />}
              {isAnalyzing(session) && <ReportAnalyzing />}
              {session.reportStatus === 'FAILED' && <ReportFailed />}
              {current?.error && <ReportLoadFailed />}
              {report && <>
              <section aria-label="종합 평가">
                <OverallFeedback report={report} />
              </section>
              <section className="mt-10" aria-labelledby="delivery-title">
                <h2 id="delivery-title" className={SECTION_TITLE}>전달력 평가</h2>
                <DeliveryAnalysis report={report} />
              </section>
              <section className="mt-10" aria-labelledby="answer-title">
                <h2 id="answer-title" className={SECTION_TITLE}>답변 평가</h2>
                <AnswerEvaluation answers={report.answers} selectionKey={`${selectionKey}:${session.id}:question`} />
              </section>
              </>}
            </motion.div>
            )}
          </main>
        </div>
      </Panel>
    </ThemeRoot>
  )
}

/* 텍스트 면접 피드백 상자와 같은 모양 */
const CARD_BOX = 'video-report-card rounded-2xl border'
/** 분석 중·실패처럼 리포트 대신 보여 주는 상태 화면: 헤더 바로 아래, 리포트 카드와 같은 흰 카드 안 가운데 */
const STATE_BASE = `${CARD_BOX} flex flex-col items-center justify-center px-6 text-center`
/** 분석 중 · 분석 실패: 아래 버튼·스피너 몫을 빼고 위를 더 띄운다 */
const STATE_BOX = `${STATE_BASE} pt-14 pb-10`
const SECTION_TITLE = 'px-1 text-[18px] leading-7 font-bold tracking-[-0.02em] text-paper'

// 말 속도 판정 기준(음절/분). 20~30대 자유 발화 연구의 평균±표준편차와 청자 평가 실험의 경계를 근거로 정했다.

// 말 속도 그래프의 무음 칸 너비와, 그 안에서 바닥까지 내려가고 올라오는 너비(viewBox 320 기준).
const SILENT_WIDTH = 48
const SILENT_SLOPE = 13
const HABIT_GRADIENTS = [
  'linear-gradient(90deg, #9abbe9, #7da8e5)',
  'linear-gradient(90deg, #b0bde7, #99abe0)',
  'linear-gradient(90deg, #c4bee5, #b3acdb)',
  'linear-gradient(90deg, #d6c6e6, #c7b3dc)',
]
/** 시선 칸 색 구간: [이 비율 이상, 파랑 진하기]. 10%부터는 10%마다 한 단계, 그 아래는 5~9% · 1~4%, 0%는 칠하지 않는다 */
const GAZE_LEVELS = [[80, 0.56], [70, 0.5], [60, 0.44], [50, 0.38], [40, 0.32], [30, 0.26], [20, 0.2], [10, 0.14], [5, 0.09], [1, 0.05]] as const
const GAZE_DIRECTIONS = ['왼쪽 위', '위', '오른쪽 위', '왼쪽', '정면', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래']

/** 목록을 불러오지 못했을 때 안내 한 줄 */
function ReportNotice({ text }: { text: string }) {
  return <p className={`${CARD_BOX} p-6 text-center text-[13px] leading-6 text-sub`}>{text}</p>
}

/** 분석 중 화면: 목록을 다시 받아 완료되면 리포트로 바뀐다. */
function ReportAnalyzing() {
  return (
    <section className={STATE_BOX} role="status" aria-live="polite">
      <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" className="mb-6 size-10 text-toss">
        <circle cx="20" cy="20" r="16" stroke="currentColor" strokeOpacity="0.1" strokeWidth="3" />
        <circle cx="20" cy="20" r="16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="25 101" className="origin-center animate-spin [animation-duration:1.2s] motion-reduce:animate-none" />
      </svg>
      <h2 className="text-[15px] leading-6 font-semibold text-paper">답변을 분석해 리포트를 만들고 있어요.</h2>
      <p className="mt-1 text-[13px] leading-6 text-mute">약 5분 정도 소요되며, 다른 화면으로 이동해도 분석은 계속 진행돼요.</p>
    </section>
  )
}

function CloseFailureNotice({ retrying, answerState, onRetry, failedAgain }: CloseFailure & { failedAgain: boolean }) {
  return (
    <section className={STATE_BOX} aria-live="polite">
      {retrying ? (
        <p role="status" className="text-[15px] leading-6 font-semibold text-paper">면접 종료를 확인하고 있어요.</p>
      ) : (
        <>
          <h2 className="text-[15px] leading-6 font-semibold text-paper">{failedAgain ? '면접 종료를 다시 요청했지만 응답을 확인하지 못했어요.' : '면접 종료 처리 중 문제가 발생했어요.'}</h2>
          <p className="mt-1 text-[13px] leading-6 break-keep text-sub">
            {answerState === 'saved' && '답변은 저장됐어요. 리포트를 받으려면 이 화면에서 다시 시도해 주세요.'}
            {answerState === 'unknown' && '마지막 답변은 저장되지 않았을 수 있어요.'}
            {answerState === 'none' && '연결 상태를 확인하고 다시 시도해 주세요.'}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-6 h-11 rounded-xl bg-toss px-6 text-[14px] font-semibold text-white transition-[background-color,scale] hover:bg-toss-hover focus-visible:ring-2 focus-visible:ring-toss/40 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            면접 종료 재시도
          </button>
        </>
      )}
    </section>
  )
}

/** 리포트 생성 실패 화면. 원인과 하지 못한 것만 알리고, 문의로 이어 준다 */
function ReportFailed() {
  return (
    <section className={STATE_BOX}>
      <h2 className="text-[15px] leading-6 font-semibold text-paper">분석 중에 문제가 생겨 리포트를 생성하지 못했어요.</h2>
      <p className="mt-1 text-[13px] leading-6 text-mute">도움이 필요하면 문의해 주세요.</p>
      {/* TODO: 문의 창구(메일·채널)가 정해지면 연결한다 */}
      {/* 메인 화면의 '텍스트로 연습하기'와 같은 글자 링크 모양 */}
      <button type="button" className="group mt-5 inline-flex items-center gap-1 rounded-sm py-2 text-[12px] font-medium text-[#596574] transition-colors duration-[180ms] hover:text-[#3182F6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-toss/40">문의하기 <span aria-hidden className="inline-block transition-transform duration-[180ms] ease-out group-hover:translate-x-[3px] motion-reduce:transform-none">→</span></button>
    </section>
  )
}

/** 리포트 조회 실패 화면. 잠시 후 다시 시도하도록 안내한다. */
function ReportLoadFailed() {
  return (
    <section className={`${STATE_BASE} py-12`}>
      <h2 className="text-[15px] leading-6 font-semibold text-paper">리포트를 불러오지 못했어요.</h2>
      <p className="mt-1 text-[13px] leading-6 text-mute">일시적인 문제일 수 있어요. 잠시 후 다시 시도해 주세요.</p>
    </section>
  )
}

/** 전달력 상세: 말 속도 추이 · 시선 분포 · 말버릇. */
function DeliveryAnalysis({ report: REPORT }: { report: VideoReport }) {
  const gradientId = useId()
  const reduceMotion = useReducedMotion()
  const speechSvg = useRef<SVGSVGElement>(null)
  const gazeProgress = useMotionValue(reduceMotion ? 1 : 0)
  useEffect(() => {
    if (reduceMotion) {
      gazeProgress.set(1)
      return
    }
    const animation = animate(gazeProgress, 1, { duration: 1.4, ease: [0.22, 1, 0.36, 1] })
    return () => animation.stop()
  }, [gazeProgress, reduceMotion])
  const [markerScale, setMarkerScale] = useState({ x: 1, y: 1 })
  useEffect(() => {
    const svg = speechSvg.current
    if (!svg) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setMarkerScale({ x: 320 / width, y: 160 / height })
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])
  const [answerIndex, setAnswerIndex] = useState<number | null>(null)
  const [gazeIndex, setGazeIndex] = useState<number | null>(null)
  // 가장 높은 방향을 고른다. 정면과 같으면 정면을 우선한다.
  const gaze = Array.isArray(REPORT.gaze) && REPORT.gaze.length === 9 && REPORT.gaze.every(value => Number.isFinite(value) && value >= 0) ? REPORT.gaze : []
  const maxGaze = Math.max(0, ...gaze)
  const mainGaze = gaze[4] === maxGaze ? 4 : gaze.indexOf(maxGaze)
  const mainGazeLabel = GAZE_DIRECTIONS[mainGaze]
  // 말이 없던 면접은 말 속도 점이 없다. 그래프 계산이 깨지지 않게 빈 값으로 두고 안내 문구를 보여 준다.
  const hasPace = !!REPORT.pace && REPORT.pace.points.length > 1 && REPORT.pace.points.every(value => Number.isFinite(value) && value >= 0)
  const hasSpeech = REPORT.duration > 0
  const fillers = hasSpeech ? REPORT.fillers : null
  const maxHabitCount = Math.max(1, ...(fillers ?? []).map(filler => filler.count))
  const hasGaze = gaze.some(value => value > 0)
  const samples = hasPace && REPORT.pace ? REPORT.pace.points : [0, 0]
  const answerStarts = hasPace && REPORT.pace ? REPORT.pace.answerStarts : [{ seq: 1, start: 0 }]
  const duration = REPORT.duration || 1
  // 값 범위에 맞춰 세로 위치를 정하고, 그래프 높이를 거의 다 쓰도록 위아래 여백을 줄인다.
  const minSample = Math.min(...samples), maxSample = Math.max(...samples)
  // 01. 답변 구간 | 서버는 무음 답변 길이를 0초로 보내서, 무음은 고정 너비로 두고 남은 너비를 말한 시간만큼 나눈다
  const silentSeqs = new Set(REPORT.answers.filter(answer => !answer.transcript).map(answer => answer.seq))
  const silentCount = answerStarts.filter(answer => silentSeqs.has(answer.seq)).length
  const secondWidth = (296 - SILENT_WIDTH * silentCount) / duration
  const answerCells = answerStarts.map(({ seq, start }, i) => {
    const silent = silentSeqs.has(seq)
    const silentBefore = answerStarts.slice(0, i).filter(answer => silentSeqs.has(answer.seq)).length
    const left = 12 + start * secondWidth + SILENT_WIDTH * silentBefore
    const width = silent ? SILENT_WIDTH : ((answerStarts[i + 1]?.start ?? duration) - start) * secondWidth
    return { seq, start, silent, left, right: left + width }
  })
  // 02. 무음 구간 | 이어진 무음 답변은 바닥 선 하나로 합친다
  const silences = answerCells.filter(cell => cell.silent).reduce<{ start: number; left: number; right: number }[]>((merged, { start, left, right }) => {
    const last = merged[merged.length - 1]
    if (last && left - last.right < 1) last.right = right
    else merged.push({ start, left, right })
    return merged
  }, [])
  // 03. 세로 위치 | 바닥은 무음 자리로 비워 두어, 느리게 말한 곳과 말이 없던 곳을 구분한다
  const lowestY = silentCount > 0 ? 122 : 144
  const toY = (value: number) => lowestY - (value - minSample) / (maxSample - minSample || 1) * (lowestY - 20)
  const sampleSeconds = duration / (samples.length - 1)
  const sampleAt = (seconds: number) => {
    const position = seconds / sampleSeconds
    const i = Math.min(Math.floor(position), samples.length - 2)
    return samples[i] + (samples[i + 1] - samples[i]) * (position - i)
  }
  // 04. 말한 구간의 점 | 앞에 있는 무음 칸만큼 오른쪽으로 민다. 무음 경계와 겹치는 점은 05의 점으로 대신한다
  const speechPoints = samples
    .map((value, i) => ({ seconds: i * sampleSeconds, value }))
    .filter(({ seconds }) => silences.every(silence => Math.abs(seconds - silence.start) >= 1))
    .map(({ seconds, value }) => ({
      x: 12 + seconds * secondWidth + SILENT_WIDTH * answerCells.filter(cell => cell.silent && cell.start <= seconds).length,
      y: toY(value),
      value,
    }))
  // 05. 무음 구간의 점 | 바닥까지 내려갔다가 다시 올라온다. 그래프 양 끝이 무음이면 끝까지 바닥에 붙인다
  const silencePoints = silences.flatMap(({ start, left, right }) => {
    const value = sampleAt(start)
    const first = left <= 12, last = right >= 307.5
    return [
      ...(first ? [] : [{ x: left, y: toY(value), value }]),
      { x: first ? left : left + SILENT_SLOPE, y: 148, value: minSample },
      { x: last ? right : right - SILENT_SLOPE, y: 148, value: minSample },
      ...(last ? [] : [{ x: right, y: toY(value), value }]),
    ]
  })
  const points = [...speechPoints, ...silencePoints].sort((a, b) => a.x - b.x)
  // 답변이 바뀌는 자리마다 경계선을 긋는다.
  const answerDividers = answerCells.slice(1).map(cell => cell.left)
  const paceValue = hasPace && REPORT.pace ? `평균 ${REPORT.pace.average}음절` : '알 수 없음'
  // 마우스를 올린 답변 구간을 찾는 양 끝(그래프 시작·끝 또는 경계선).
  const answerEdges = [12, ...answerDividers, 308]
  // 인접 구간의 기울기를 이어 준다. 실제 측정점을 지나면서 극값 밖으로 꺾이거나 튀지 않는다.
  const slopes = points.slice(1).map((point, i) => (point.y - points[i].y) / (point.x - points[i].x))
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0]
    if (i === points.length - 1) return slopes[slopes.length - 1]
    const left = slopes[i - 1], right = slopes[i]
    return left * right <= 0 ? 0 : 2 * left * right / (left + right)
  })
  const segments = points.slice(1).map((end, i) => {
    const start = points[i]
    const dx = (end.x - start.x) / 3
    return { start, end, c1: { x: start.x + dx, y: start.y + tangents[i] * dx }, c2: { x: end.x - dx, y: end.y - tangents[i + 1] * dx } }
  })
  const curve = `M ${points[0].x},${points[0].y} ${segments.map(({ c1, c2, end }) => `C ${c1.x},${c1.y} ${c2.x},${c2.y} ${end.x},${end.y}`).join(' ')}`
  // 그래프와 이동 원이 같은 곡선·길이를 사용한다. 영상과 연결 전인 3초 목업 재생.
  const lengths = segments.map(({ start, end, c1, c2 }) => {
    let previous: { x: number; y: number } = start
    let length = 0
    for (let step = 1; step <= 16; step++) {
      const t = step / 16, u = 1 - t
      const current = { x: u ** 3 * start.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * end.x, y: u ** 3 * start.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * end.y }
      length += Math.hypot(current.x - previous.x, current.y - previous.y)
      previous = current
    }
    return length
  })
  const durations = lengths.map((length, i) => length / ((points[i].value + points[i + 1].value) / 2))
  const normalizedStops = (values: number[]) => {
    const total = values.reduce((sum, value) => sum + value, 0)
    if (!Number.isFinite(total) || total <= 0) return Array.from({ length: values.length + 1 }, (_, i) => i / values.length).join(';')
    const cumulative = values.reduce<number[]>((stops, value) => [...stops, stops[stops.length - 1] + value], [0])
    return cumulative.map((value, i) => i === cumulative.length - 1 ? 1 : value / total).join(';')
  }
  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className={`${CARD_BOX} soft-gloss-card flex min-w-0 flex-col p-5`}>
          <MetricHeading title="말 속도" value={paceValue} />
          {!hasPace && <div aria-hidden className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] flex-col justify-center">
            <div className="relative h-[112px] w-full translate-y-3">
            <svg viewBox="0 0 320 160" className="h-[112px] w-full" preserveAspectRatio="none">
              <path d="M48 108 C74 100 92 132 112 128 S140 56 160 64 S184 140 204 132 S226 12 250 16 S270 62 276 106" fill="none" stroke="#d5d5d5" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="absolute top-[10%] left-[78.125%] size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#cecece]" />
            </div>
            <div className="mt-1 h-4" />
          </div>}
          {hasPace && <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] flex-col justify-center">
            <div className="relative">
            <svg ref={speechSvg} viewBox="0 0 320 160" role="img" aria-label="면접 전반의 말 속도 추이와 답변 구간" className="h-[112px] w-full" preserveAspectRatio="none">
              <defs>
                <clipPath id={`${gradientId}-reveal`}>
                  <rect x={reduceMotion ? 0 : -320} y={reduceMotion ? 0 : -200} width="320" height={reduceMotion ? 160 : 560}>
                    {!reduceMotion && <animateMotion path={curve} dur="3s" fill="freeze" calcMode="linear" keyPoints={normalizedStops(lengths)} keyTimes={normalizedStops(durations)} />}
                  </rect>
                </clipPath>
                <linearGradient id={`${gradientId}-line`} gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="308" y2="0">
                  <stop offset="0%" stopColor="#a8c4ec" />
                  <stop offset="50%" stopColor="#7da8e5" />
                  <stop offset="100%" stopColor="#96a3dd" />
                </linearGradient>
                <linearGradient id={`${gradientId}-area`} gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="308" y2="0">
                  <stop offset="0%" stopColor="#b3cdf0" />
                  <stop offset="50%" stopColor="#8fb3ea" />
                  <stop offset="100%" stopColor="#a7b0e3" />
                </linearGradient>
                <linearGradient id={`${gradientId}-fade`} gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="152">
                  <stop offset="0%" stopColor="white" stopOpacity="0.2" />
                  <stop offset="65%" stopColor="white" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="white" stopOpacity="0" />
                </linearGradient>
                {answerIndex !== null && <>
                  {/* 진한 선이 구간 양 끝에서 원래 선으로 자연스럽게 이어지도록 가장자리를 흐린다. */}
                  <linearGradient id={`${gradientId}-answer-fade`} gradientUnits="userSpaceOnUse" x1={answerEdges[answerIndex]} y1="0" x2={answerEdges[answerIndex + 1]} y2="0">
                    <stop offset="0%" stopColor="white" stopOpacity="0" />
                    <stop offset="25%" stopColor="white" stopOpacity="1" />
                    <stop offset="75%" stopColor="white" stopOpacity="1" />
                    <stop offset="100%" stopColor="white" stopOpacity="0" />
                  </linearGradient>
                  <mask id={`${gradientId}-answer`} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="160">
                    <rect x={answerEdges[answerIndex]} y="0" width={answerEdges[answerIndex + 1] - answerEdges[answerIndex]} height="160" fill={`url(#${gradientId}-answer-fade)`} />
                  </mask>
                </>}
                <mask id={`${gradientId}-area-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="160"><rect width="320" height="160" fill={`url(#${gradientId}-fade)`} /></mask>
              </defs>
              <g onMouseLeave={() => setAnswerIndex(null)}>
                {answerCells.map((_, i) => (
                  <rect key={i} x={answerEdges[i]} y="0" width={answerEdges[i + 1] - answerEdges[i]} height="160" fill="#4c8fe8" fillOpacity={0} onMouseEnter={() => setAnswerIndex(i)} onClick={() => setAnswerIndex(i)} />
                ))}
              </g>
              <g aria-hidden className="pointer-events-none">
                {answerDividers.map(x => <line key={x} x1={x} y1="8" x2={x} y2="152" stroke="#cbd3de" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />)}
              </g>
              <g clipPath={`url(#${gradientId}-reveal)`} className="pointer-events-none">
                <path d={`${curve} L 308,152 L 12,152 Z`} fill={`url(#${gradientId}-area)`} mask={`url(#${gradientId}-area-mask)`} />
                <path d={curve} fill="none" stroke={`url(#${gradientId}-line)`} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                {answerIndex !== null && <path d={curve} fill="none" stroke="#6a90d8" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" mask={`url(#${gradientId}-answer)`} />}
              </g>
              <g transform={reduceMotion ? `translate(${points[0].x} ${points[0].y})` : undefined} aria-hidden className="pointer-events-none">
                <circle r="3.5" fill="#6f95dd" transform={`scale(${markerScale.x} ${markerScale.y})`} />
                {!reduceMotion && <>
                  <animateMotion path={curve} dur="3s" fill="freeze" calcMode="linear" keyPoints={normalizedStops(lengths)} keyTimes={normalizedStops(durations)} />
                  <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.03;0.97;1" dur="3s" fill="freeze" />
                </>}
              </g>
            </svg>
            </div>
            {/* 질문 번호는 답변 구간의 가운데 아래에 둔다. */}
            <div className="relative mt-1 h-4 text-[10px] leading-4 text-mute tabular-nums">
              {answerCells.map(({ seq, left, right }) => <span key={seq} className="absolute -translate-x-1/2" style={{ left: `${(left + right) / 2 / 320 * 100}%` }}>Q{seq}</span>)}
            </div>
          </div>}
          <p className="mt-auto pt-3 text-center text-[12px] leading-5 text-mute">{hasPace ? '답변 중 말 속도가 어떻게 변했는지 담았어요.' : '답변 음성을 분석할 수 없어 말 속도를 측정하지 못했어요.'}</p>
        </section>
        <section className={`${CARD_BOX} soft-gloss-card flex min-w-0 flex-col p-5`}>
          <MetricHeading title="시선" value={hasGaze ? <>{mainGazeLabel} <AnimatedPercent value={maxGaze} progress={gazeProgress} /></> : '알 수 없음'} />
          {!hasGaze && <div aria-hidden className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] items-center justify-center">
            <div className="grid h-[112px] w-[86%] max-w-[300px] grid-cols-3 gap-1.5">
              {Array.from({ length: 9 }, (_, i) => <div key={i} className="grid place-items-center rounded-lg bg-[#f5f6f8] text-[11px] text-[#9aa4b0]">-%</div>)}
            </div>
          </div>}
          {hasGaze && <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] items-center justify-center">
          <div role="group" aria-label="시선 방향별 분포" onMouseLeave={() => setGazeIndex(null)} className="grid h-[112px] w-[86%] max-w-[300px] grid-cols-3 gap-1.5">
            {gaze.map((value, i) => (
              <AnimatedGazeCell key={i} index={i} value={value} main={mainGaze === i} active={gazeIndex === i} onActive={setGazeIndex} progress={gazeProgress} />
            ))}
          </div>
          </div>}
          <p className="mt-auto pt-1 text-center text-[12px] leading-5 text-mute">{hasGaze ? '답변하는 동안 시선이 머문 곳을 표시했어요.' : '답변 영상을 분석할 수 없어 시선을 확인하지 못했어요.'}</p>
        </section>
      <section className={`${CARD_BOX} soft-gloss-card flex min-w-0 flex-col p-5`}>
        <MetricHeading title="말버릇" value={fillers ? `총 ${fillers.reduce((total, filler) => total + filler.count, 0)}회` : '알 수 없음'} />
        <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] flex-col justify-center">
          {fillers?.length === 0 && <div aria-hidden className="mx-auto grid size-[72px] translate-y-2 place-items-center">
            <svg viewBox="0 0 72 72" fill="none" className="size-[64px]">
              <path d="M13 36c0-13 7-19 18-19v8c-6 0-9 4-9 8h9v19H13ZM41 36c0-13 7-19 18-19v8c-6 0-9 4-9 8h9v19H41Z" fill="#dce9fa" />
              <path d="M18 50h9M46 50h9" stroke="#9ab9e3" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>}
          {!fillers && <div aria-hidden className="translate-y-1.5 grid grid-cols-[minmax(48px,max-content)_minmax(0,1fr)_24px] items-center gap-x-3 gap-y-5">
            {[80, 58, 36].map(width => <div key={width} className="col-span-3 grid grid-cols-subgrid items-center">
              <span className="text-[11px] text-[#9aa4b0]">-</span>
              <span className="h-2 rounded-full bg-[#e9ecf0]" style={{ width: `${width}%` }} />
              <span className="text-right text-[10px] text-[#9aa4b0]">-회</span>
            </div>)}
          </div>}
          {/* 단어 칸은 가장 긴 단어에 맞춰 모든 줄이 같은 위치에서 막대를 시작한다 */}
          {fillers && fillers.length > 0 && <div role="list" aria-label="표현별 말버릇 발생 횟수" className="translate-y-1.5 grid grid-cols-[minmax(48px,max-content)_minmax(0,1fr)_24px] gap-x-3 gap-y-5">
            {fillers.map(({ word, count }, index) => (
              <div key={word} role="listitem" className="group col-span-3 grid grid-cols-subgrid items-center">
                <span className="text-[11px] text-sub">{word}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[#f0f2f5]">
                  <motion.span initial={reduceMotion ? false : { width: 0 }} animate={{ width: `${count / maxHabitCount * 100}%` }} transition={{ duration: reduceMotion ? 0 : 1.2, delay: reduceMotion ? 0 : index * 0.08, ease: [0.22, 1, 0.36, 1] }} className="block h-full rounded-full transition-[filter] duration-150 group-hover:brightness-90 motion-reduce:transition-none" style={{ background: HABIT_GRADIENTS[index] }} />
                </span>
                <span className="text-right text-[10px] text-mute tabular-nums">{count}회</span>
              </div>
            ))}
          </div>}
        </div>
        <p className="mt-auto pt-3 text-center text-[12px] leading-5 text-mute">
          {!hasSpeech ? '답변 음성을 분석할 수 없어 말버릇을 확인하지 못했어요.'
            : !fillers ? '말버릇 분석 결과를 확인할 수 없어요.'
            : fillers.length > 0 ? '나도 모르게 나온 말버릇을 모았어요.'
            : '답변에서 말버릇이 발견되지 않았어요.'}
        </p>
      </section>
    </div>
  )
}

function AnimatedPercent({ value, progress }: { value: number; progress: MotionValue<number> }) {
  const text = useTransform(progress, current => `${Math.round(current * value)}%`)
  return <motion.span className="tabular-nums">{text}</motion.span>
}

function AnimatedGazeCell({ index, value, main, active, onActive, progress }: { index: number; value: number; main: boolean; active: boolean; onActive: (index: number | null) => void; progress: MotionValue<number> }) {
  // 비율 구간마다 파랑을 진하게 칠한다. 0%는 회색 바탕, 가장 높은 칸만 보라빛을 더한다.
  const level = GAZE_LEVELS.find(([min]) => value >= min)?.[1] ?? 0
  const background = useTransform(progress, current => level === 0
    ? '#f5f6f8'
    : `${main ? `radial-gradient(ellipse at 20% 20%, rgba(168, 148, 221, ${0.16 * current}), transparent 65%), ` : ''}radial-gradient(ellipse at 55% 55%, rgba(103, 158, 232, ${level * current}), rgba(103, 158, 232, ${level * 0.4 * current}) 100%), #f5f6f8`)
  return <motion.button type="button" aria-label={`${GAZE_DIRECTIONS[index]} ${value}%`} onMouseEnter={() => onActive(index)} onFocus={() => onActive(index)} onBlur={() => onActive(null)} onClick={() => onActive(index)} className={`grid place-items-center rounded-lg text-[11px] tabular-nums transition-[color,filter] duration-150 focus-visible:outline-2 focus-visible:outline-[#858b93] motion-reduce:transition-none ${active ? 'brightness-[0.97] text-[#303d4d]' : main ? 'text-[#505979]' : 'text-[#7b8490]'} ${main ? 'font-semibold' : ''}`} style={{ background }}><AnimatedPercent value={value} progress={progress} /></motion.button>
}

function MetricHeading({ title, value }: { title: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <h3 className="flex shrink-0 items-center gap-1.5 text-[14px] font-bold text-paper">
          <svg viewBox="0 0 24 24" className="size-[18px] shrink-0 text-[#414b57]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {title === '말 속도' ? <><path d="M4 16a8 8 0 1 1 16 0" /><path d="m12 13 4-4" /><circle cx="12" cy="14" r="1.5" /></> : title === '시선' ? <g fill="currentColor" stroke="none"><path fillRule="evenodd" d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Zm11 4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z" clipRule="evenodd" /><circle cx="12" cy="12" r="2.5" /></g> : <><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" stroke="none" /><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3" /></>}
          </svg>
        {title}
      </h3>
      <span aria-hidden className="h-px min-w-0 flex-1 bg-[repeating-linear-gradient(to_right,#e9edf2_0px,#e9edf2_2px,transparent_2px,transparent_4px)]" />
      <span className="shrink-0 text-[11px] font-normal text-mute tabular-nums">{value}</span>
    </div>
  )
}

/** 분석이 완료된 질문만 답변과 개선 방향을 볼 수 있다. */
function AnswerEvaluation({ answers, selectionKey }: { answers: VideoReport['answers']; selectionKey: string }) {
  const [selected, setSelected] = useState(() =>
    selectReportAnswer(answers, Number(readReportSelection(selectionKey))),
  )
  const reduceSelectionMotion = useReducedMotion()
  const active = answers[selected]
  return (
    <div className={`mt-4 ${CARD_BOX} overflow-hidden`}>
      <div className="grid md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="min-w-0 bg-white p-5 sm:p-6">
        <div role="img" aria-label="면접 답변 영상 자리" className="aspect-video w-full rounded-2xl bg-black" />
      </div>
      <div className="min-w-0 border-t border-[#f0f1f4] bg-white p-2 md:border-t-0">
        <ol aria-label="면접 질문 선택" className="space-y-1">
        {answers.map(({ seq, question, status }, index) => (
          <li key={seq} className="relative">
            {selected === index && <motion.span aria-hidden initial={false} layoutId={reduceSelectionMotion ? undefined : 'video-report-question-highlight'} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="pointer-events-none absolute inset-0 z-[1] rounded-lg bg-[#f4f6f9]" />}
            <button type="button" disabled={status !== 'DONE'} onClick={() => { setSelected(index); rememberReportSelection(selectionKey, String(index)) }} aria-pressed={selected === index} aria-controls="answer-evaluation-detail" className={`relative z-[2] flex w-full items-baseline gap-2 rounded-lg px-3 py-3 text-left text-[11px] leading-5 font-normal break-keep transition-colors focus-visible:outline-2 focus-visible:outline-[#b8bbc0] ${status !== 'DONE' ? 'cursor-default text-[#6b7684]' : selected === index ? 'font-medium text-[#191f28]' : 'text-[#414b57] hover:bg-[#fafafa]'}`}>
              <span className="shrink-0">Q{seq}.</span>
              <span className={`min-w-0 flex-1 ${status === null ? 'line-through decoration-[#9aa4b0]' : ''}`}>{question}{status === null && <span className="sr-only"> (미제출)</span>}</span>
              {status === 'FAILED' && <span className="shrink-0 font-medium text-[#d96b6b]">분석 실패</span>}
            </button>
          </li>
        ))}
        </ol>
      </div>
      </div>
      {active && <section id="answer-evaluation-detail" aria-label={`Q${active.seq} 답변과 개선 예시`} className="min-w-0 border-t border-[#f0f1f4] bg-white p-5 sm:p-6">
          <section aria-labelledby="transcript-title" className="min-w-0">
            <h4 id="transcript-title" className="flex min-h-5 items-center gap-2 text-[13px] leading-5 font-semibold text-black">
              <svg viewBox="0 0 24 24" className="size-4 shrink-0 translate-y-[0.5px] text-[#414b57]" fill="currentColor" aria-hidden><path d="M6 3a4 4 0 0 0-4 4v7a4 4 0 0 0 4 4h1v3a1 1 0 0 0 1.6.8L13.67 18H18a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H6Z" /></svg>
              내 답변
            </h4>
            <p className="mt-2 text-[13px] leading-7 font-normal break-keep text-[#191f28]">{active.transcript || '녹음된 답변에서 말소리가 들리지 않아 답변 내용을 글로 옮기지 못했어요.'}</p>
          </section>
        <section aria-labelledby="suggestion-title" className="mt-6 border-t border-[#edf0f3] pt-5">
          <h4 id="suggestion-title" className="flex min-h-5 items-center gap-2 text-[13px] leading-5 font-semibold text-black">
            <svg viewBox="0 0 24 24" className="size-4 shrink-0 translate-y-[0.5px] text-[#414b57]" fill="currentColor" aria-hidden><path d="m16.6 3.4 4 4 1-1a2.83 2.83 0 0 0-4-4l-1 1ZM15.2 4.8 3.7 16.3a2 2 0 0 0-.5.9L2 22l4.8-1.2a2 2 0 0 0 .9-.5L19.2 8.8l-4-4Z" /></svg>
            개선 방향
          </h4>
          <p className="mt-2 text-[13px] leading-7 font-normal break-keep text-[#191f28]">{active.improvedAnswer ?? '글로 옮긴 답변이 없어 이 질문의 개선 방향은 만들지 못했어요.'}</p>
        </section>
      </section>}
    </div>
  )
}

/** 리포트 도입부의 총평. 별도 섹션 제목을 반복하지 않는다. */
function OverallFeedback({ report: REPORT }: { report: VideoReport }) {
  const reduceMotion = useReducedMotion()
  return (
    <div className="grid items-stretch gap-4 sm:grid-cols-[156px_minmax(0,1fr)]">
    <section aria-label={`면접 점수 100점 만점에 ${REPORT.score}점`} className={`${CARD_BOX} soft-gloss-card relative flex items-center justify-center p-5 sm:p-0`}>
      <div role="meter" aria-label="면접 점수" aria-valuemin={0} aria-valuemax={100} aria-valuenow={REPORT.score} className="w-32 max-w-full sm:absolute sm:inset-4 sm:w-auto">
        <svg viewBox="0 0 144 144" className="block w-full sm:h-full" aria-hidden>
          <circle cx="72" cy="72" r="48" fill="none" stroke="#dce6f5" strokeWidth="24" />
          <motion.circle cx="72" cy="72" r="48" transform="rotate(-90 72 72)" fill="none" stroke="#7da8e5" strokeOpacity={REPORT.score > 0 ? 1 : 0} strokeWidth="24" strokeLinecap="round" strokeDasharray={Math.PI * 96} initial={reduceMotion ? false : { strokeDashoffset: Math.PI * 96 }} animate={{ strokeDashoffset: REPORT.score >= 100 ? 0 : Math.max(36, Math.PI * 96 * (1 - REPORT.score / 100)) }} transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.22, 1, 0.36, 1] }} />
          <text x="72" y="72" textAnchor="middle" dominantBaseline="central" className="fill-[#191f28] text-[20px] font-bold tabular-nums">{REPORT.score}</text>
        </svg>
      </div>
    </section>
    <section className={`${CARD_BOX} soft-gloss-card min-w-0 p-6 sm:p-7`} aria-labelledby="overall-title">
      <h2 id="overall-title" className="flex items-center gap-2.5 text-[15px] font-semibold text-paper">
        <svg viewBox="0 0 24 24" fill="none" className="size-6 shrink-0 text-[#7da8e8]" aria-hidden>
          <path d="m10 2 2.3 5.7L18 10l-5.7 2.3L10 18l-2.3-5.7L2 10l5.7-2.3L10 2Z" fill="currentColor" />
          <path d="m19 14 1.4 3.6L24 19l-3.6 1.4L19 24l-1.4-3.6L14 19l3.6-1.4L19 14Z" fill="currentColor" opacity="0.6" />
        </svg>
        총평
      </h2>
      <p className="mt-4 text-[13px] leading-7 font-normal break-keep text-[#191f28]">{REPORT.summary}</p>
    </section>
    </div>
  )
}
