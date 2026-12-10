// 화상 면접 결과(리포트) mock: 서버 API 없이 가짜 데이터로 피드백 구성을 보기 위한 화면.
// 텍스트 면접처럼 왼쪽 사이드바(지난 화상 면접 목록) + 오른쪽 결과.
// 종합평가 → 전달력 평가(영상·음성 분석) → 질의응답 평가(답변 전반).
// 점수·지표·영상은 아직 목업이다.
import { animate, motion, type MotionValue, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { AppHeader, Panel, ThemeRoot } from '../components/AppShell'
import InterviewPreparation from '../components/InterviewPreparation'
import { SidebarIcon } from '../components/SidebarIcon'
import { VideoTagFilter } from '../components/VideoTagFilter'
import { jobTitle } from '../components/jobs'
import { additionalAnswers, additionalReports } from '../data/interviewReportMocks'
import { useMember } from '../lib/api'

/** 프로젝트 면접의 기본 목업 평가. */
const REPORT = {
  score: 78, // 화면 구성 확인용 점수. 실제 평가 결과와 연결 전이다.
  // 전달력 상세값도 UI 확인용 목업이다. 실제 영상 분석값과 연결하지 않았다.
  duration: 84,
  speech: { average: 142, samples: [128, 135, 142, 138, 156, 161, 149, 145, 137, 132, 140, 142] },
  gaze: [2, 4, 1, 5, 71, 3, 3, 9, 2],
  habits: [{ label: '음', times: [13, 28, 46, 69] }, { label: '어', times: [21, 51, 76] }, { label: '그러니까', times: [34, 59] }],
  summary: '프로젝트의 문제와 본인의 역할을 연결하는 흐름이 자연스러웠고, 면접 전반의 자세도 안정적이었어요. 다만 설명이 길어질수록 말이 빨라지고, 기술 선택의 근거가 충분히 드러나지 않았어요. 다음 면접에서는 결론부터 짧게 말하고, 선택한 이유를 다른 대안과 비교해 설명해 보세요.',
}
type MockReport = typeof REPORT
const REPORTS = { 프로젝트: REPORT, ...additionalReports }
type InterviewKind = keyof typeof REPORTS

const PROJECT_QUESTIONS = [
    { question: '진행한 프로젝트를 소개하고, 본인이 맡은 역할을 설명해 주세요.', improvedAnswer: '저는 AI 면접 연습 서비스 PrePair에서 프론트엔드 개발을 맡았습니다. 사용자가 질문에 답하고 피드백을 확인하는 과정을 편하게 만드는 데 집중했습니다. 텍스트 면접과 화상 면접 화면을 구현했고, 질문 확인부터 답변 제출, 피드백 확인까지 이어지는 화면 흐름을 설계했습니다.' },
    { question: '프로젝트에서 해당 기술을 선택한 이유는 무엇인가요? 다른 대안과 비교해 설명해 주세요.', improvedAnswer: '화면의 재사용성과 팀의 개발 경험을 기준으로 React와 TypeScript를 선택했습니다. React는 질문과 피드백처럼 반복되는 화면을 컴포넌트로 나누기 좋았고, 팀원에게도 익숙했습니다. TypeScript는 초기 타입 작성이 필요하지만 API 연동 과정의 실수를 미리 확인할 수 있어, 개발 속도와 유지보수를 함께 고려한 선택이었습니다.' },
    { question: '개발 중 가장 어려웠던 문제는 무엇이었고, 어떻게 해결했나요?', improvedAnswer: '가장 어려웠던 문제는 질문이 바뀔 때 녹화 상태와 화면 상태가 어긋나는 현상이었습니다. 원인을 확인하기 위해 상태 변경 순서를 로그로 추적했습니다. 이후 녹화 종료가 완료된 다음 질문을 전환하도록 처리 순서를 수정했습니다. 이 경험을 통해 비동기 작업에서는 완료 시점과 다음 동작의 관계를 명확하게 설계해야 한다는 점을 배웠습니다.' },
    { question: '팀원과 의견이 달랐던 경험이 있다면, 어떻게 조율했나요?', improvedAnswer: '화면에 기능을 많이 보여줄지, 면접 시작에 집중할지를 두고 의견이 달랐습니다. 저는 취향으로 결정하기보다 사용자의 면접 시작 흐름을 함께 살펴보자고 제안했습니다. 그 과정에 꼭 필요한 기능은 남기고 나머지는 별도 화면으로 옮기는 데 합의했습니다. 공통된 판단 기준을 먼저 정하는 것이 의견 조율에 도움이 됐습니다.' },
    { question: '프로젝트를 다시 진행한다면 어떤 부분을 개선하고 싶나요?', improvedAnswer: '면접 준비와 시작 과정을 우선 개선하고 싶습니다. 먼저 사용자가 어느 단계에서 멈추거나 이탈하는지 데이터를 확인하겠습니다. 그 결과를 바탕으로 불필요한 입력이나 단계를 줄이고, 변경 전후의 면접 시작률을 비교하겠습니다. 기능을 늘리기 전에 실제로 사용을 어렵게 만드는 부분부터 확인하고 싶습니다.' },
  ]

/** 지난 화상 면접 목록 (mock). 종류별로 하나씩 표시한다. */
const SESSIONS = [
  { id: 's3', set: '프로젝트' as const, date: '12.08 (화)', occurredAt: '2026-12-08', finished: true },
  { id: 's2', set: 'AI 활용' as const, date: '12.07 (월)', occurredAt: '2026-12-07', finished: true },
  { id: 's1', set: '공통' as const, date: '12.06 (일)', occurredAt: '2026-12-06', finished: true },
]

function readReportSelection(key: string) {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function rememberReportSelection(key: string, value: string) {
  try { sessionStorage.setItem(key, value) } catch { /* 저장이 막혀도 질문 선택은 유지한다. */ }
}

export default function InterviewReport() {
  const member = useMember()
  const selectionKey = `prepair:video-report:${member?.memberId ?? 'guest'}`
  const reduceMotion = useReducedMotion()
  const [collapsed, setCollapsed] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [tag, setTag] = useState('전체')
  const [query, setQuery] = useState('')
  const visibleSessions = SESSIONS.filter(item => {
    const title = item.set === '프로젝트' ? PROJECT_QUESTIONS[0].question : additionalAnswers[item.set][0].question
    return (tag === '전체' || item.set === tag) && title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  })
  const tagCounts = Object.fromEntries(SESSIONS.map(item => [item.set, SESSIONS.filter(session => session.set === item.set).length]))
  const [activeId, setActiveId] = useState(() => {
    const saved = readReportSelection(selectionKey)
    return SESSIONS.find(item => item.id === saved)?.id ?? SESSIONS[0].id
  })
  const session = SESSIONS.find((s) => s.id === activeId) ?? SESSIONS[0]
  const report = REPORTS[session.set]
  const currentJob = member?.job ? `${jobTitle(member.job).replace(/개발자$/, '개발')} 직무` : null
  const nickname = member?.nickname?.trim()
  const reportDate = new Date(`${session.occurredAt}T00:00:00`).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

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
          className={`z-[6] hidden h-8 w-8 place-items-center rounded-lg text-mute transition-[translate,color] duration-300 hover:text-paper focus-visible:outline-2 focus-visible:outline-toss motion-reduce:transition-none sm:grid ${collapsed ? 'absolute top-[24px] left-[calc(3.5rem-12px)] xl:left-[calc(3.5rem-36px)]' : 'fixed top-[76px] left-14 translate-x-[132px] lg:translate-x-[196px]'}`}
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
            <label className="mx-2 mt-2 flex items-center gap-1.5 border-b border-tint/10 pb-1.5 text-mute focus-within:border-tint/25 focus-within:text-paper">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                aria-label="질문 검색"
                placeholder="질문 검색"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-0 flex-1 bg-transparent text-[16px] leading-5 text-paper outline-none placeholder:text-dim sm:text-[13px]"
              />
            </label>
            <VideoTagFilter active={tag} counts={tagCounts} onChange={next => {
              setTag(next)
              if (next !== '전체' && session.set !== next) {
                const first = SESSIONS.find(item => item.set === next)
                if (first) { setActiveId(first.id); rememberReportSelection(selectionKey, first.id) }
              }
            }} />
            <ul className="mt-1.5 min-h-0 flex-1 overflow-y-auto">
              {visibleSessions.length === 0 && <li className="px-2 py-6 text-center text-[12px] text-mute">조건에 맞는 면접 기록이 없어요.</li>}
              {visibleSessions.map((s) => {
                const on = s.id === activeId
                const title = s.set === '프로젝트' ? PROJECT_QUESTIONS[0].question : additionalAnswers[s.set][0].question
                return (
                  <li key={s.id} className="group relative">
                    {on && <motion.span layoutId="video-active-row" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-0 rounded-xl bg-white/55 ring-1 ring-white/80" />}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(s.id)
                        rememberReportSelection(selectionKey, s.id)
                      }}
                      aria-current={on ? 'page' : undefined}
                      title={title}
                      className="relative flex w-full items-center gap-2 px-3 py-2.5 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[11.5px] text-mute tabular-nums">
                          <span role="img" aria-label={s.finished ? '분석 완료' : '분석 중'} className={`grid size-3.5 shrink-0 place-items-center rounded-full ${s.finished ? 'bg-tint/10 text-sub' : 'border border-dashed border-dim'}`}>
                            {s.finished && <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
                          </span>
                          <span className="font-medium text-toss">{s.set}</span>
                          <time dateTime={s.occurredAt} className="ml-auto shrink-0 text-[10.5px]">{s.date}</time>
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
            <motion.div initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="w-full min-w-0">
              <header className="pt-3 pb-6 sm:pt-4 sm:pb-8">
                {currentJob && <p className="mb-2 translate-y-[8px] px-1 text-[15px] leading-6 font-semibold tracking-[-0.01em] text-paper">{currentJob}</p>}
                <h1 className="translate-y-[2px] text-[clamp(24px,2.5vw,34px)] leading-[1.35] font-bold tracking-[-0.03em] break-words text-paper">{nickname ? `${nickname}님의 면접 리포트` : '나의 면접 리포트'}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-0.5 text-[12px] leading-5 font-normal tracking-[-0.01em] text-[#6f7a85]">
                  <span className="rounded-[7px] border border-[#edf0f5] bg-[linear-gradient(115deg,#edf5ff_0%,#f2efff_100%)] px-2 py-0.5 text-[11px] font-medium text-[#3182f6]">{session.set}</span>
                  <time dateTime={session.occurredAt}>{reportDate}</time>
                  <span>{Math.ceil(report.duration / 60)}분 소요</span>
                </div>
              </header>
              <section aria-labelledby="overall-section-title">
                <h2 id="overall-section-title" className={SECTION_TITLE}>종합 평가</h2>
                <div className="mt-4"><OverallFeedback key={session.id} report={report} /></div>
              </section>
              <section className="mt-10" aria-labelledby="delivery-title">
                <h2 id="delivery-title" className={SECTION_TITLE}>전달력 평가</h2>
                <DeliveryAnalysis key={session.id} report={report} />
              </section>
              <section className="mt-10" aria-labelledby="answer-title">
                <h2 id="answer-title" className={SECTION_TITLE}>질의응답 평가</h2>
                <AnswerEvaluation key={session.id} kind={session.set} selectionKey={`${selectionKey}:${session.id}:question`} />
              </section>
            </motion.div>
          </main>
        </div>
      </Panel>
    </ThemeRoot>
  )
}

/* 텍스트 면접 피드백 상자와 같은 모양 */
const CARD_BOX = 'video-report-card rounded-2xl border'
const SECTION_TITLE = 'px-1 text-[18px] leading-7 font-bold tracking-[-0.02em] text-paper'
const REPORT_BODY = 'text-[13px] leading-7 font-normal break-keep text-[#191f28]'

const timeLabel = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const HABIT_GRADIENTS = [
  'linear-gradient(90deg, #9abbe9, #7da8e5)',
  'linear-gradient(90deg, #b0bde7, #99abe0)',
  'linear-gradient(90deg, #c4bee5, #b3acdb)',
]
const GAZE_DIRECTIONS = ['왼쪽 위', '위', '오른쪽 위', '왼쪽', '정면', '오른쪽', '왼쪽 아래', '아래', '오른쪽 아래']

/** 전달력 상세 목업: 말 속도 추이 · 시선 분포 · 말버릇 구간. */
function DeliveryAnalysis({ report: REPORT }: { report: MockReport }) {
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
  const [gazeIndex, setGazeIndex] = useState<number | null>(null)
  const [habitIndex, setHabitIndex] = useState<number | null>(null)
  const maxHabitCount = Math.max(1, ...REPORT.habits.map(habit => habit.times.length))
  const mostFrequentHabit = REPORT.habits.reduce((most, habit) => habit.times.length > most.times.length ? habit : most)
  const samples = REPORT.speech.samples
  const points = samples.map((value, i) => ({ x: 12 + i * 296 / (samples.length - 1), y: 140 - (value - 100) * 1.5 }))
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
    let previous = start
    let length = 0
    for (let step = 1; step <= 16; step++) {
      const t = step / 16, u = 1 - t
      const current = { x: u ** 3 * start.x + 3 * u ** 2 * t * c1.x + 3 * u * t ** 2 * c2.x + t ** 3 * end.x, y: u ** 3 * start.y + 3 * u ** 2 * t * c1.y + 3 * u * t ** 2 * c2.y + t ** 3 * end.y }
      length += Math.hypot(current.x - previous.x, current.y - previous.y)
      previous = current
    }
    return length
  })
  const durations = lengths.map((length, i) => length / ((samples[i] + samples[i + 1]) / 2))
  const normalizedStops = (values: number[]) => {
    const total = values.reduce((sum, value) => sum + value, 0)
    const cumulative = values.reduce<number[]>((stops, value) => [...stops, stops[stops.length - 1] + value], [0])
    return cumulative.map((value, i) => i === cumulative.length - 1 ? 1 : value / total).join(';')
  }
  return (
    <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className={`${CARD_BOX} flex min-w-0 flex-col p-5`}>
          <MetricHeading title="말 속도" value={`${REPORT.speech.average} 단어/분`} />
          <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] flex-col justify-center">
            <svg ref={speechSvg} viewBox="0 0 320 160" role="img" aria-label="면접 전반의 말 속도 추이" className="h-[112px] w-full" preserveAspectRatio="none">
              <defs>
                <clipPath id={`${gradientId}-reveal`}>
                  <rect x={reduceMotion ? 0 : -320} y={reduceMotion ? 0 : -200} width="320" height={reduceMotion ? 160 : 560}>
                    {!reduceMotion && <animateMotion path={curve} dur="3s" fill="freeze" calcMode="linear" keyPoints={normalizedStops(lengths)} keyTimes={normalizedStops(durations)} />}
                  </rect>
                </clipPath>
                <linearGradient id={`${gradientId}-line`} gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="308" y2="0">
                  <stop offset="0%" stopColor="#95bdea" />
                  <stop offset="35%" stopColor="#649ee7" />
                  <stop offset="65%" stopColor="#8e98df" />
                  <stop offset="100%" stopColor="#85b3e6" />
                </linearGradient>
                <linearGradient id={`${gradientId}-area`} gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="308" y2="0">
                  <stop offset="0%" stopColor="#91bbed" />
                  <stop offset="35%" stopColor="#78a8ec" />
                  <stop offset="65%" stopColor="#a4a0e7" />
                  <stop offset="100%" stopColor="#91bbed" />
                </linearGradient>
                <linearGradient id={`${gradientId}-fade`} gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="152">
                  <stop offset="0%" stopColor="white" stopOpacity="0.2" />
                  <stop offset="65%" stopColor="white" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="white" stopOpacity="0" />
                </linearGradient>
                <mask id={`${gradientId}-area-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="160"><rect width="320" height="160" fill={`url(#${gradientId}-fade)`} /></mask>
              </defs>
              <g clipPath={`url(#${gradientId}-reveal)`}>
                <path d={`${curve} L 308,152 L 12,152 Z`} fill={`url(#${gradientId}-area)`} mask={`url(#${gradientId}-area-mask)`} />
                <path d={curve} fill="none" stroke={`url(#${gradientId}-line)`} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </g>
              <g transform={reduceMotion ? `translate(${points[0].x} ${points[0].y})` : undefined} aria-hidden>
                <circle r="3.5" fill="#4c8fe8" transform={`scale(${markerScale.x} ${markerScale.y})`} />
                {!reduceMotion && <>
                  <animateMotion path={curve} dur="3s" fill="freeze" calcMode="linear" keyPoints={normalizedStops(lengths)} keyTimes={normalizedStops(durations)} />
                  <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.03;0.97;1" dur="3s" fill="freeze" />
                </>}
              </g>
            </svg>
            <div className="mt-1 flex justify-between px-[3.75%] text-[10px] text-mute tabular-nums">
              {[0, 0.25, 0.5, 0.75, 1].map(ratio => <span key={ratio}>{timeLabel(Math.round(REPORT.duration * ratio))}</span>)}
            </div>
          </div>
          <p className="mt-auto pt-3 text-center text-[12px] leading-5 text-mute">설명이 길어지는 중반에 말이 빨라졌어요.</p>
        </section>
        <section className={`${CARD_BOX} flex min-w-0 flex-col p-5`}>
          <MetricHeading title="시선" value={<>정면 <AnimatedPercent value={REPORT.gaze[4]} progress={gazeProgress} /></>} />
          <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] items-center justify-center">
          <div role="group" aria-label="시선 방향별 분포" onMouseLeave={() => setGazeIndex(null)} className="grid h-[112px] w-[86%] max-w-[300px] grid-cols-3 gap-1.5">
            {REPORT.gaze.map((value, i) => (
              <AnimatedGazeCell key={i} index={i} value={value} active={gazeIndex === i} onActive={setGazeIndex} progress={gazeProgress} />
            ))}
          </div>
          </div>
          <p className="mt-auto pt-1 text-center text-[12px] leading-5 text-mute">{gazeIndex === null ? '주로 정면을 보며 답변했어요.' : `${GAZE_DIRECTIONS[gazeIndex]} 방향 · ${REPORT.gaze[gazeIndex]}%`}</p>
        </section>
      <section className={`${CARD_BOX} flex min-w-0 flex-col p-5`}>
        <MetricHeading title="말버릇" value={`총 ${REPORT.habits.reduce((total, habit) => total + habit.times.length, 0)}회`} />
        <div className="mx-auto my-4 flex h-[136px] w-full max-w-[360px] flex-col justify-center">
          <div role="group" aria-label="표현별 말버릇 발생 횟수" onMouseLeave={() => setHabitIndex(null)} className="space-y-5">
            {REPORT.habits.map(({ label, times }, index) => (
              <button key={label} type="button" aria-label={`${label} ${times.length}회`} onMouseEnter={() => setHabitIndex(index)} onFocus={() => setHabitIndex(index)} onBlur={() => setHabitIndex(null)} onClick={() => setHabitIndex(index)} className="grid w-full grid-cols-[48px_minmax(0,1fr)_24px] items-center gap-3 rounded-md text-left focus-visible:outline-2 focus-visible:outline-toss">
                <span className="text-[11px] text-sub">{label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[#f0f2f5]">
                  <motion.span initial={reduceMotion ? false : { width: 0 }} animate={{ width: `${times.length / maxHabitCount * 100}%` }} transition={{ duration: reduceMotion ? 0 : 1.2, delay: reduceMotion ? 0 : index * 0.08, ease: [0.22, 1, 0.36, 1] }} className={`block h-full rounded-full transition-[filter] duration-150 motion-reduce:transition-none ${habitIndex === index ? 'brightness-90' : ''}`} style={{ background: HABIT_GRADIENTS[index] }} />
                </span>
                <span className="text-right text-[10px] text-mute tabular-nums">{times.length}회</span>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-auto pt-3 text-center text-[12px] leading-5 text-mute">{habitIndex !== null ? `‘${REPORT.habits[habitIndex].label}’이 총 ${REPORT.habits[habitIndex].times.length}회 나타났어요.` : `‘${mostFrequentHabit.label}’이 가장 자주 나타났어요.`}</p>
      </section>
    </div>
  )
}

function AnimatedPercent({ value, progress }: { value: number; progress: MotionValue<number> }) {
  const text = useTransform(progress, current => `${Math.round(current * value)}%`)
  return <motion.span className="tabular-nums">{text}</motion.span>
}

function AnimatedGazeCell({ index, value, active, onActive, progress }: { index: number; value: number; active: boolean; onActive: (index: number | null) => void; progress: MotionValue<number> }) {
  const background = useTransform(progress, current => index === 4
    ? `radial-gradient(ellipse at 20% 20%, rgba(168, 148, 221, ${0.16 * current}), transparent 65%), radial-gradient(ellipse at 55% 55%, rgba(103, 158, 232, ${(0.14 + value / 100 * 0.5) * current}), transparent 95%), #eaf1fc`
    : `rgb(${245 - value * current}, ${246 - value * current}, ${248 - value * current})`)
  return <motion.button type="button" aria-label={`${GAZE_DIRECTIONS[index]} ${value}%`} onMouseEnter={() => onActive(index)} onFocus={() => onActive(index)} onBlur={() => onActive(null)} onClick={() => onActive(index)} className={`grid place-items-center rounded-lg text-[11px] tabular-nums transition-[color,filter] duration-150 focus-visible:outline-2 focus-visible:outline-[#858b93] motion-reduce:transition-none ${active ? 'brightness-[0.97] text-[#303d4d]' : index === 4 ? 'text-[#505979]' : 'text-[#7b8490]'} ${index === 4 ? 'font-semibold' : ''}`} style={{ background }}><AnimatedPercent value={value} progress={progress} /></motion.button>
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

/** 면접 종류별 질문 5개. 현재는 구성 확인용 목업이다. */
function AnswerEvaluation({ kind, selectionKey }: { kind: InterviewKind; selectionKey: string }) {
  const [selected, setSelected] = useState(() => {
    const saved = Number(readReportSelection(selectionKey))
    return Number.isInteger(saved) && saved >= 0 && saved < 5 ? saved : 0
  })
  const reduceSelectionMotion = useReducedMotion()
  // 질문별 영상 URL과 STT 응답 API 연결 전의 예시 답변이다.
  const projectTranscripts = [
    'AI 면접 연습 서비스 PrePair를 개발했어요. 저는 프론트엔드를 맡아서 텍스트 면접과 화상 면접 화면을 구현했습니다. 사용자가 질문을 확인하고 답변한 뒤 피드백까지 자연스럽게 볼 수 있도록 화면 흐름을 설계했어요.',
    'React와 TypeScript를 사용했어요. 컴포넌트로 화면을 나누기 편하고, 타입을 통해 API 연동 과정에서 생기는 실수를 줄일 수 있다고 생각했습니다. 팀원들도 React에 익숙해서 빠르게 개발할 수 있었어요.',
    '화상 면접에서 질문이 바뀔 때 녹화 상태와 화면 상태가 맞지 않는 문제가 있었어요. 상태가 변경되는 순서를 로그로 확인한 뒤, 녹화 종료를 기다리고 다음 질문으로 넘어가도록 수정했습니다.',
    '처음에는 한 화면에 기능을 많이 보여주자는 의견과 단순하게 만들자는 의견이 있었어요. 사용자가 면접을 시작하는 흐름을 기준으로 필요한 기능을 정리하고, 나머지는 다른 화면으로 옮기는 방향으로 합의했어요.',
    '실제 사용자의 면접 진행 데이터를 먼저 확인하고 싶어요. 어느 단계에서 멈추거나 나가는지 확인해서, 면접 준비와 시작 과정부터 개선하고 싶습니다.',
  ]

  const alternative = kind === '프로젝트' ? undefined : additionalAnswers[kind]
  const questions = alternative ?? PROJECT_QUESTIONS
  const transcripts = alternative ? alternative.map(answer => answer.transcript) : projectTranscripts
  const active = questions[selected]
  return (
    <div className={`mt-4 ${CARD_BOX} grid overflow-hidden md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]`}>
      <ol aria-label="면접 질문 선택" className="min-w-0 space-y-1 border-b border-[#f0f1f4] bg-[radial-gradient(280px_240px_at_0%_0%,#f5f9ff,transparent_80%),radial-gradient(280px_280px_at_100%_100%,#faf7fd,transparent_80%),linear-gradient(150deg,#fcfdff,#fcfbfe)] p-2 md:border-r md:border-r-[#f7f8fa] md:border-b-0">
        {questions.map(({ question }, index) => (
          <li key={question} className="relative">
            {selected === index && <motion.span aria-hidden initial={false} layoutId={reduceSelectionMotion ? undefined : 'video-report-question-highlight'} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} className="pointer-events-none absolute inset-0 z-[1] rounded-lg bg-white" />}
            <button type="button" onClick={() => { setSelected(index); rememberReportSelection(selectionKey, String(index)) }} aria-pressed={selected === index} aria-controls="answer-evaluation-detail" className={`relative z-[2] flex w-full items-baseline gap-2 rounded-lg px-3 py-3 text-left text-[11px] leading-5 font-normal break-keep transition-colors focus-visible:outline-2 focus-visible:outline-[#b8bbc0] ${selected === index ? 'text-[#191f28]' : 'text-[#6b7684] hover:bg-[#fafafa]'}`}>
              <span className="shrink-0">Q{index + 1}.</span>
              <span className="min-w-0">{question}</span>
            </button>
          </li>
        ))}
      </ol>
      <section id="answer-evaluation-detail" aria-label={`Q${selected + 1} 답변과 개선 예시`} className="min-w-0 bg-white p-5 sm:p-6">
        <div className="grid items-start gap-6 xl:grid-cols-[min(42%,360px)_minmax(0,1fr)]">
          <div className="w-full max-w-[360px]">
            <div role="img" aria-label={`Q${selected + 1} 답변 영상 자리`} className="aspect-video rounded-xl bg-black" />
          </div>
          <section aria-labelledby="transcript-title" className="min-w-0">
            <h4 id="transcript-title" className="flex min-h-5 items-center gap-2 text-[13px] leading-5 font-semibold text-black">
              <svg viewBox="0 0 24 24" className="size-4 shrink-0 translate-y-[0.5px] text-[#414b57]" fill="currentColor" aria-hidden><path d="M6 3a4 4 0 0 0-4 4v7a4 4 0 0 0 4 4h1v3a1 1 0 0 0 1.6.8L13.67 18H18a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H6Z" /></svg>
              내 답변
            </h4>
            <p className="mt-2 text-[12px] leading-7 font-normal break-keep text-[#191f28]">{transcripts[selected]}</p>
          </section>
        </div>
        <section aria-labelledby="suggestion-title" className="mt-6 border-t border-[#edf0f3] pt-5">
          <h4 id="suggestion-title" className="flex min-h-5 items-center gap-2 text-[13px] leading-5 font-semibold text-black">
            <svg viewBox="0 0 24 24" className="size-4 shrink-0 translate-y-[0.5px] text-[#414b57]" fill="currentColor" aria-hidden><path d="m16.6 3.4 4 4 1-1a2.83 2.83 0 0 0-4-4l-1 1ZM15.2 4.8 3.7 16.3a2 2 0 0 0-.5.9L2 22l4.8-1.2a2 2 0 0 0 .9-.5L19.2 8.8l-4-4Z" /></svg>
            이렇게 답해 보세요
          </h4>
          <p className="mt-2 text-[12px] leading-7 font-normal break-keep text-[#191f28]">{active.improvedAnswer}</p>
        </section>
      </section>
    </div>
  )
}

/** 리포트 도입부의 총평. 별도 섹션 제목을 반복하지 않는다. */
function OverallFeedback({ report: REPORT }: { report: MockReport }) {
  const reduceMotion = useReducedMotion()
  return (
    <div className="grid items-stretch gap-4 sm:grid-cols-[156px_minmax(0,1fr)]">
    <section aria-label={`면접 점수 100점 만점에 ${REPORT.score}점`} className={`${CARD_BOX} relative flex items-center justify-center p-5 sm:p-0`}>
      <div role="meter" aria-label="면접 점수" aria-valuemin={0} aria-valuemax={100} aria-valuenow={REPORT.score} className="w-32 max-w-full sm:absolute sm:inset-4 sm:w-auto">
        <svg viewBox="0 0 144 144" className="block w-full sm:h-full" aria-hidden>
          <circle cx="72" cy="72" r="48" fill="none" stroke="#dce6f5" strokeWidth="24" />
          <motion.circle cx="72" cy="72" r="48" transform="rotate(-90 72 72)" fill="none" stroke="#7da8e5" strokeWidth="24" strokeLinecap="round" strokeDasharray={Math.PI * 96} initial={reduceMotion ? false : { strokeDashoffset: Math.PI * 96 }} animate={{ strokeDashoffset: Math.PI * 96 * (1 - REPORT.score / 100) }} transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.22, 1, 0.36, 1] }} />
          <text x="72" y="72" textAnchor="middle" dominantBaseline="central" className="fill-[#191f28] text-[15px] font-bold tabular-nums">{REPORT.score}</text>
        </svg>
      </div>
    </section>
    <section className={`${CARD_BOX} min-w-0 p-6 sm:p-7`} aria-labelledby="overall-title">
      <h2 id="overall-title" className="flex items-center gap-2.5 text-[15px] font-semibold text-paper">
        <svg viewBox="0 0 24 24" fill="none" className="size-6 shrink-0 text-[#7da8e8]" aria-hidden>
          <path d="m10 2 2.3 5.7L18 10l-5.7 2.3L10 18l-2.3-5.7L2 10l5.7-2.3L10 2Z" fill="currentColor" />
          <path d="m19 14 1.4 3.6L24 19l-3.6 1.4L19 24l-1.4-3.6L14 19l3.6-1.4L19 14Z" fill="currentColor" opacity="0.6" />
        </svg>
        총평
      </h2>
      <p className={`mt-4 ${REPORT_BODY}`}>{REPORT.summary}</p>
    </section>
    </div>
  )
}
