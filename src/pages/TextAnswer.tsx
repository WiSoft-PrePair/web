import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { type CSSProperties, type FormEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { useSpeechInput } from '../components/useSpeechInput'
import { ApiError } from '../lib/api'
import { answerAttemptsReducer, createAnswerAttempts, PENDING_ATTEMPT } from '../lib/answerAttempts'
import { parsePartialJson } from '../lib/partialJson'
import { type Answer, fetchAnswers, fetchQuestion, type Highlight, type QuestionDetail, submitAnswer } from '../lib/questionApi'
import { type Parts, size, slice, useTyped } from '../lib/useTyped'
import { useAnswerOutlet } from './AnswerList'

const MOCK_FEEDBACK = {
  score: 86,
  answer: '팀 프로젝트에서 상품 목록 API의 응답 속도를 개선한 경험이 있습니다. 서비스에 등록된 상품이 늘어나면서 목록 화면이 늦게 표시됐고, 필터를 적용하면 응답 시간이 더 길어졌습니다. 저는 백엔드 조회 로직과 성능 검증을 맡아 먼저 모니터링 지표와 쿼리 로그를 확인했습니다.\n\n로그를 분석한 결과, 상품 목록을 조회한 뒤 각 상품의 판매자와 카테고리 정보를 개별적으로 불러오는 N+1 문제가 있었습니다. 상품 20개를 표시하는 요청 하나에서 수십 번의 쿼리가 실행되고 있었습니다. 팀원과 조회에 필요한 필드를 정리한 뒤, 필요한 데이터를 한 번에 가져오도록 조회 전용 쿼리를 작성했습니다. 페이지네이션 결과가 달라지지 않는지도 기존 조회 결과와 비교했습니다.\n\n추가로 실행 계획을 확인해 필터 조건에서 전체 테이블을 읽는 구간을 발견했습니다. 실제 검색 조건의 사용 빈도와 정렬 방식을 살펴보고 카테고리와 등록일을 기준으로 복합 인덱스를 추가했습니다. 인덱스를 무작정 늘리지 않기 위해 상품 등록과 수정 요청의 처리 시간도 함께 측정했습니다.\n\n검증은 상품 데이터 10만 건, 동시 사용자 100명이라는 동일한 조건에서 진행했습니다. 평균 응답 시간은 820ms에서 210ms로 줄었고, 상위 지연 구간과 데이터베이스 CPU 사용량도 함께 낮아졌습니다. 캐시가 없는 첫 요청과 반복 요청을 나눠 측정해 특정 조건에서만 좋아지는 것은 아닌지 확인했습니다.\n\n배포 후에는 응답 시간과 오류율을 대시보드로 관찰하고, 문제가 생기면 이전 조회 방식으로 되돌릴 수 있도록 준비했습니다. 이 경험을 통해 성능 문제는 추측으로 해결하기보다 병목을 측정하고, 같은 조건에서 개선 효과와 부작용을 함께 검증하는 것이 중요하다는 점을 배웠습니다.',
  summary: '원인 분석부터 개선 결과까지 흐름이 명확하고, 응답 시간의 변화를 수치로 설명한 점이 좋아요. 테스트 조건과 기술 선택의 이유도 구체적이에요. 본인이 내린 핵심 판단을 조금 더 강조하면 문제 해결 역량이 더욱 잘 드러날 거예요.',
  marks: [],
  guide: '- 개선 전후를 비교한 테스트 조건을 구체적으로 설명해 보세요.\n예) 동일한 데이터 10만 건과 동시 사용자 100명 조건에서 응답 시간을 비교했습니다.\n- 기술 선택의 이유와 본인의 역할을 덧붙여 보세요.\n예) 조회 조건의 사용 빈도를 분석해 인덱스 순서를 정했고, 팀원과 실행 계획을 함께 검토했습니다.',
  followUps: ['복합 인덱스의 컬럼 순서는 어떤 기준으로 결정했나요?', '평균 응답 시간 외에 어떤 지표로 개선 효과를 검증했나요?'],
}

const EASE = [0.22, 1, 0.36, 1] as const

/** 질문과 최신 답변 피드백을 넓은 리포트 형태로 보여 준다. */
export default function TextAnswer() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const mockState = import.meta.env.DEV && id === 'mock' ? searchParams.get('state') : null
  // 마지막으로 불러온 질문. undefined = 아직 없음(처음), null = 없거나 실패 → 목록으로
  // 다른 질문으로 옮기는 동안에도 비우지 않고 그대로 둔다 (빈 화면 · 뼈대 깜빡임 없이 이어지게)
  const [data, setData] = useState<{ record: QuestionDetail; answers: Answer[]; answersError: boolean } | null>()
  // 지금 주소의 질문을 받는 중인지 (받는 동안 이전 화면을 살짝 흐리게), 0.3초가 넘었는지 (넘으면 뼈대)
  const [loading, setLoading] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (id === 'mock') return
    let alive = true // 빠르게 다른 질문으로 옮기면 늦게 온 이전 질문 응답은 버린다
    setLoading(true)
    setSlow(false)
    const late = window.setTimeout(() => alive && setSlow(true), 300)
    // 답변 조회 실패는 빈 기록과 구분한다. 실패한 동안 새 답변 작성 화면을 열지 않는다.
    Promise.all([fetchQuestion(id), fetchAnswers(id).then(
      answers => ({ answers, answersError: false }),
      () => ({ answers: [] as Answer[], answersError: true }),
    )]).then(
      ([record, result]) => {
        if (!alive) return
        setData({ record, ...result })
        setLoading(false)
      },
      () => alive && setData(null),
    )
    return () => {
      alive = false
      window.clearTimeout(late)
    }
  }, [id])
  if (mockState === 'empty' || mockState === 'error') {
    const record: QuestionDetail = { id: 'mock', question: '서비스 응답 속도를 개선한 경험을 설명해 주세요.', tag: '문제 해결', date: '2026년 12월 14일' }
    return mockState === 'empty'
      ? <AnswerDoc record={record} initial={[]} preview />
      : <AnswerLoadError />
  }
  if (id === 'mock') return (
    <div>
      <header className="px-1 pt-4 pb-5">
        <h1 className="text-[16px] leading-[1.55] font-semibold text-paper sm:text-[18px]">서비스 응답 속도를 개선한 경험을 설명해 주세요.</h1>
        <div className="mt-3 flex items-center gap-3 text-[12px] leading-5 text-mute">
          <span className="rounded-[7px] border border-[#edf0f5] bg-[linear-gradient(115deg,#edf5ff_0%,#f2efff_100%)] px-2 py-0.5 text-[11px] font-medium text-[#3182f6]">문제 해결</span>
          <span>2026년 12월 14일</span>
          <span>Mock</span>
        </div>
      </header>
      <MarkedFeedback {...MOCK_FEEDBACK} />
    </div>
  )
  if (data === null) return <Navigate to="/app/answer" replace />
  // 빠른 최초 응답은 뼈대를 끼우지 않는다. 0.3초 이상 걸릴 때만 표시한다.
  if (!data) return slow ? <AnswerSkeleton /> : <div aria-busy="true" aria-label="질문을 불러오는 중" className="min-h-[60svh]" />
  if (loading && slow) return <AnswerSkeleton />
  // 받는 동안은 이전 질문을 살짝 흐리게 두고(누를 수 없게), 새 질문이 오면 아래에서 살짝 떠오르며 나타난다
  return (
    <motion.div
      key={data.record.id}
      aria-busy={loading || undefined}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: loading ? 0.5 : 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      className={loading ? 'pointer-events-none' : undefined}
    >
      {data.answersError ? (
        <AnswerLoadError />
      ) : <AnswerDoc record={data.record} initial={data.answers} />}
    </motion.div>
  )
}

function AnswerLoadError() {
  return (
    <div role="alert" className="flex min-h-[32svh] flex-col items-center justify-center px-4 py-8 text-center sm:mt-[36px] sm:min-h-[60svh] sm:py-0">
      <div aria-hidden="true" className="mb-5 flex h-[112px] w-[140px] shrink-0 items-center justify-center">
        <div className="relative h-[92px] w-[120px]">
          <div className="absolute top-2.5 left-2 h-[82px] w-[112px] rounded-xl bg-[#e9f2ff]" />
          <svg viewBox="0 0 112 82" fill="none" className="absolute top-0 left-0 h-[82px] w-[112px] rounded-xl border border-[#edf1f6] bg-white shadow-[0_4px_12px_-7px_rgba(45,70,110,0.18)]">
            <rect x="17" y="21" width="45" height="3" rx="1.5" fill="#e4e8ef" />
            <rect x="17" y="31" width="33" height="3" rx="1.5" fill="#edf0f5" />
            <path d="M18 50h53M18 60h37" stroke="#e8edf5" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 6" />
          </svg>
          <svg viewBox="0 0 36 36" fill="none" className="absolute right-[-2px] bottom-[-2px] size-9 rounded-full border-[3px] border-white bg-[#e9f2ff] text-[#7da2d5]">
            <path d="M24 14a7 7 0 1 0 .8 6M24 9v5h-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      <h2 className="text-[16px] leading-6 font-semibold tracking-[-0.02em] text-[#414c5c]">답변 기록을 불러오지 못했어요.</h2>
      <p className="mt-2 min-h-[44px] text-[12px] leading-[22px] font-normal text-[#8a95a5]">잠시 후 다시 시도해 주세요.</p>
    </div>
  )
}

/** 최종 리포트 배치와 같은 로딩 자리. */
function AnswerSkeleton() {
  return <div aria-busy="true" aria-label="질문을 불러오는 중" className="w-full animate-pulse space-y-6 pt-4 lg:pt-[calc(1rem+8px)]">
    <div className="h-9 w-52 rounded-t-lg bg-tint/[0.06]" />
    <div className="space-y-3"><div className="h-6 w-4/5 rounded bg-tint/[0.06]" /><div className="h-4 w-40 rounded bg-tint/[0.06]" /></div>
    <div className="grid grid-cols-[144px_minmax(0,1fr)] gap-3"><div className="h-32 rounded-2xl bg-tint/[0.06]" /><div className="h-32 rounded-2xl bg-tint/[0.06]" /></div>
    <div className="h-72 rounded-2xl bg-tint/[0.06]" />
  </div>
}

function AnswerDoc({ record, initial, preview = false }: { record: QuestionDetail; initial: Answer[]; preview?: boolean }) {
  const { refresh } = useAnswerOutlet()
  // 저장된 답변과 생성 중인 답변을 한 차수 선택 상태로 관리한다.
  const [{ attempts, pending, selectedId }, dispatchAttempts] = useReducer(answerAttemptsReducer, initial, createAnswerAttempts)
  const [draft, setDraft] = useState('')
  const [open, setOpen] = useState(initial.length === 0)
  const composer = useRef<HTMLDivElement>(null)
  const tabList = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (open) composer.current?.querySelector('textarea')?.focus({ preventScroll: true })
  }, [open])
  // 보내는 중인 답변 (페리가 살펴보는 동안 내 말풍선으로 먼저 보여 준다)
  const [live, setLive] = useState('') // 만들어지는 중인 피드백 (서버가 보낸 조각을 이어 붙인 JSON 글자)
  const [fresh, setFresh] = useState<string | null>(null) // 이 화면에서 막 도착한 답변 id: 형광펜을 긋는 효과로 칠한다
  const [doneId, setDoneId] = useState<string | null>(null) // 서버 저장은 끝났지만 글자를 아직 다 못 보여 준 답변 id
  // 글자는 조각이 오는 대로가 아니라 경과 시간으로 한 글자씩 보여 준다. 저장이 끝나도 다 보여 줄 때까지 같은 자리에서 이어 가고, 그 뒤에 확정 피드백(형광펜)으로 바꾼다
  const parts = useMemo(() => feedbackParts(live), [live])
  const total = size(parts)
  const typed = useTyped(total, !!reduce)
  const typing = doneId !== null && typed < total ? doneId : null
  const view = liveView(parts, typed, pending !== null || typing !== null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const attemptCount = attempts.length + (pending ? 1 : 0)
  const activeAttempt = attempts.find(answer => answer.id === selectedId)
  const tabs = [
    ...attempts.map((answer, index) => ({ id: answer.id, label: `답변 ${index + 1}` })),
    ...(pending !== null ? [{ id: PENDING_ATTEMPT, label: `답변 ${attempts.length + 1}` }] : []),
    ...(open ? [{ id: 'draft', label: '새 답변' }] : []),
  ]
  const activeTab = open ? 'draft' : selectedId
  const chooseTab = (id: string) => {
    if (id === 'draft') setOpen(true)
    else {
      dispatchAttempts({ type: 'select', id })
      setOpen(false)
    }
  }
  useLayoutEffect(() => {
    const list = tabList.current
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !active) return
    if (active.offsetLeft < list.scrollLeft) list.scrollLeft = active.offsetLeft
    else if (active.offsetLeft + active.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = active.offsetLeft + active.offsetWidth - list.clientWidth
  }, [activeTab])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = draft.trim()
    if (preview || !text || pending) return
    dispatchAttempts({ type: 'submit', text })
    setOpen(false)
    setDraft('')
    setSubmitError(null)
    setLive('')
    setDoneId(null)
    const send = submitAnswer(record.id, text, (chunk) => setLive((prev) => prev + chunk))
    send
      .then((a) => {
        dispatchAttempts({ type: 'complete', answer: a })
        setFresh(a.id)
        setDoneId(a.id)
        refresh() // 사이드바의 답변 완료 표시를 새로
      })
      .catch((err) => {
        dispatchAttempts({ type: 'fail' })
        setDraft(text)
        setOpen(true)
        setSubmitError(err instanceof ApiError ? err.message : '답변을 보내지 못했어요. 다시 시도해 주세요.')
      })
  }

  return (
    <div className="flex min-h-[calc(100svh-7.5rem)] w-full flex-col">
      <div className="pt-3 lg:pt-[calc(1rem+8px)]">
        <div className="relative flex items-end border-b border-[#f0f2f6] pl-[2px]">
          <div ref={tabList} role="tablist" aria-label="답변 기록" className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex min-w-0 items-end gap-0 overflow-x-auto overflow-y-hidden" onKeyDown={event => {
            const target = event.target as HTMLElement
            if (target.getAttribute('role') !== 'tab') return
            const index = tabs.findIndex(tab => tab.id === activeTab)
            const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
            if (next < 0) return
            event.preventDefault()
            chooseTab(tabs[next].id)
            target.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
          }}>
            {tabs.map(tab => <button key={tab.id} id={`answer-tab-${tab.id}`} type="button" role="tab" aria-selected={activeTab === tab.id} aria-controls="answer-panel" tabIndex={activeTab === tab.id ? 0 : -1} onClick={() => chooseTab(tab.id)} className={`relative h-9 shrink-0 cursor-pointer bg-transparent px-[14px] first:pl-1 text-[12px] leading-5 transition-colors before:absolute before:top-1/2 before:left-0 before:h-3 before:w-px before:-translate-y-1/2 before:bg-[#dfe4ec] first:before:hidden focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-toss/40 ${activeTab === tab.id ? 'font-medium text-paper' : 'font-normal text-mute hover:text-paper'}`}>
              {tab.label}
              {tab.id === PENDING_ATTEMPT && <span className="sr-only"> 분석 중</span>}
            </button>)}
          </div>
          {!open && <button type="button" aria-label="새 답변 쓰기" title="새 답변 쓰기" disabled={pending !== null || open} onClick={() => setOpen(true)} className="relative h-9 shrink-0 cursor-pointer whitespace-nowrap bg-transparent px-[14px] text-[12px] leading-5 font-normal text-mute before:absolute before:top-1/2 before:left-0 before:h-3 before:w-px before:-translate-y-1/2 before:bg-[#dfe4ec] transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-toss/40 disabled:cursor-default disabled:opacity-40">
            새 답변
          </button>}
        </div>
      </div>
      <div id="answer-panel" role="tabpanel" aria-labelledby={activeTab ? `answer-tab-${activeTab}` : undefined} className="relative">
      <header className="px-1 pt-4 pb-5">
        <Link to="/app/answer" className="mb-3 inline-flex text-[12px] text-mute sm:hidden">목록으로</Link>
        <h1 className="min-w-0 max-w-[1000px] text-[16px] leading-[1.55] font-semibold tracking-[-0.02em] text-paper sm:text-[18px]">{record.question}</h1>
        <div className="mt-3 flex items-center gap-3 text-[12px] leading-5 text-mute">
          <span className="rounded-[7px] border border-[#edf0f5] bg-[linear-gradient(115deg,#edf5ff_0%,#f2efff_100%)] px-2 py-0.5 text-[11px] font-medium text-[#3182f6]">{record.tag}</span>
          <span>{record.date}</span>
        </div>
      </header>

      <div className="min-w-0 flex-1 flow-root">
        {!open && attemptCount > 0 ? (
          <section aria-label="선택한 답변과 피드백" className="min-w-0">
            {activeAttempt && (activeAttempt.id === typing
              ? <LiveFeedback answer={activeAttempt.answer} view={view} />
              : <Feedback attempt={activeAttempt} sweep={activeAttempt.id === fresh && pending === null} />)}
            {selectedId === PENDING_ATTEMPT && pending !== null && <LiveFeedback answer={pending} view={view} />}
          </section>
        ) : (
          <section ref={composer} aria-label="답변 작성" className="min-w-0">

            <AnswerInput value={draft} onChange={setDraft} onSubmit={submit} sending={pending !== null} first={attempts.length === 0} />
            {submitError && <p role="alert" className="mt-2 text-[12px] text-[#e5484d]">{submitError}</p>}
          </section>
        )}
      </div>
      </div>
    </div>
  )
}

/* ───────── 형광펜 ───────── */

/**
 * 형광펜은 한 가지 색(연한 노랑): 파랑·연보라 위주인 화면 바탕과 섞이지 않고 한눈에 형광펜으로 읽히게.
 * 좋고 나쁨을 색으로 가르지 않고, 말풍선의 평가 글로 말한다. 평소 alpha, 올렸을 때 on 진하기
 */
const MARK = { label: '평가', rgb: '152,184,239', alpha: 0.25, on: 0.45 } as const

/**
 * 형광펜: 고른 농도로 칠하고 양 끝만 비스듬하게 잘라(104도) 펜으로 쓱 그은 것처럼. 모서리도 서로 다르게 둥글린다.
 * 줄이 바뀌어도 줄마다 같은 모양(box-decoration-break: clone). 참고: Obsidian 'realistic highlight'에서 끝의 진한 자국만 뺀 형태
 */
// 진하기는 CSS 변수(--mark-a)로: index.css의 @property 덕분에 그라데이션 안의 값도 부드럽게 바뀐다
const marker = (alpha: number): CSSProperties & { '--mark-a': number } => {
  const rgb = MARK.rgb
  return {
    '--mark-a': alpha,
    transition: '--mark-a 150ms ease-out',
    backgroundImage: `linear-gradient(104deg, rgba(${rgb},0) 0.9%, rgba(${rgb},var(--mark-a)) 2.4%, rgba(${rgb},var(--mark-a)) 96%, rgba(${rgb},0) 98%)`,
    borderRadius: '0.5em 0.25em',
    margin: '0 -0.2em',
    padding: '0.05em 0.3em',
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
  }
}

/** 형광펜 구간을 start 순으로 두고, 답변 길이를 벗어나거나 앞 구간과 겹치는 것은 버린다 (서버가 보장하지만 화면이 깨지지 않게 한 번 더) */
const validMarks = (text: string, list: Highlight[]) => {
  const kept: Highlight[] = []
  for (const h of [...list].sort((x, y) => x.start - y.start)) {
    const end = kept.at(-1)?.end ?? 0
    if (h.start >= end && h.end > h.start && h.end <= text.length) kept.push(h)
  }
  return kept
}

/** 페리가 인용한 내 답변: 짚은 구간만 연한 노랑 형광펜. 글자색은 모두 같고 형광펜으로만 강조. 올리거나 누르면 평가 말풍선 */
function Marked({ text, marks, sweep = false }: { text: string; marks: Highlight[]; sweep?: boolean }) {
  // 설명 말풍선: 마우스를 올리거나(hover) 키보드·터치로 포커스하면(focus) 연다. 한 번에 하나만: 마우스를 올린 쪽이 우선
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  // 스쳐 지나갈 때 번쩍이지 않게: 0.12초 머물면 열고, 뗀 뒤 0.08초 여유를 두고 닫는다
  const hoverTimer = useRef(0)
  const hoverTo = (index: number | null, delay: number) => {
    window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => setHovered(index), delay)
  }
  useEffect(() => () => window.clearTimeout(hoverTimer.current), [])
  // 형광펜 구간 사이사이는 일반 글자로 이어 붙인다
  const parts: ReactNode[] = []
  let pos = 0
  for (const [i, m] of marks.entries()) {
    if (m.start > pos) parts.push(<span key={`t${pos}`}>{text.slice(pos, m.start)}</span>)
    const open = (hovered ?? focused) === m.start
    parts.push(
      <span key={m.start} onMouseEnter={() => hoverTo(m.start, 120)} onMouseLeave={() => hoverTo(null, 80)}>
        <mark
          tabIndex={0}
          onFocus={() => setFocused(m.start)}
          onBlur={() => setFocused(null)}
          // 커서는 기본 화살표 그대로, 올리거나 포커스하면 형광펜만 한 단계 진해져 반응한다는 걸 알린다
          // sweep: 막 도착한 피드백이면 왼쪽에서 오른쪽으로 펜을 긋듯 칠한다. 여러 개면 앞에서부터 조금씩 늦게
          className={`cursor-default bg-transparent text-inherit outline-none focus-visible:ring-2 focus-visible:ring-toss/40 ${sweep ? 'mark-sweep' : ''}`}
          style={{ ...marker(open ? MARK.on : MARK.alpha), ...(sweep && { animationDelay: `${i * 180}ms` }) }}
        >
          {text.slice(m.start, m.end)}
        </mark>
        {/* 화면 낭독기용: 색 대신 글로 무엇인지 읽어 준다 */}
        <span className="sr-only">
          ({MARK.label}: {m.content})
        </span>
        {/* 설명 말풍선: 구간 끝의 보이지 않는 기준점 위에 띄운다 */}
        <span className="relative inline-block w-0 align-top">
          <AnimatePresence>
            {open && (
              <MarkTip content={m.content} />
            )}
          </AnimatePresence>
        </span>
      </span>,
    )
    pos = m.end
  }
  if (pos < text.length) parts.push(<span key={`t${pos}`}>{text.slice(pos)}</span>)
  return parts
}

/**
 * 형광펜 설명 말풍선: 구간 끝 위에 가운데 맞춰 뜨되, 인용 상자(data-mark-box) 좌우를 넘으면 안쪽으로 밀어 넣는다
 * (화면 영역이 overflow-x-clip이라 넘으면 잘린다)
 */
function MarkTip({ content }: { content: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shift, setShift] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    const box = el?.closest('[data-mark-box]')?.getBoundingClientRect()
    if (!el || !box) return
    // 상자 끝에서 12px 안쪽까지만 (끝에 딱 붙으면 화면 영역 경계에서 테두리·그림자가 잘린다)
    const r = el.getBoundingClientRect()
    const left = box.left + 12
    const right = box.right - 12
    setShift(r.left < left ? left - r.left : r.right > right ? right - r.right : 0)
  }, [])
  return (
    <motion.span
      ref={ref}
      aria-hidden
      role="tooltip"
      // 문장 쪽(아래 가운데)에서 살짝 커지며 올라온다
      initial={{ opacity: 0, y: 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.98 }}
      transition={{ duration: 0.18, ease: EASE }}
      style={{ marginLeft: shift, transformOrigin: 'bottom center' }}
      className="absolute bottom-[calc(100%+8px)] left-1/2 z-10 block w-max max-w-[min(600px,calc(100vw-48px))] -translate-x-1/2 rounded-xl bg-card px-4 py-3 text-left text-[13px] leading-relaxed whitespace-normal text-soft shadow-[0_8px_24px_-8px_rgba(16,24,40,0.25),0_0_0_1px_rgba(16,24,40,0.06)]"
    >
      {/* 평가는 '- '로 시작하는 줄마다 불릿 하나. 불릿이 아닌 줄은 그대로 */}
      {content.split('\n').map((line, i) => {
        const t = line.trim()
        if (!t) return null
        const bullet = t.startsWith('- ')
        return (
          <span key={i} className={`flex gap-2 ${i > 0 ? 'mt-1' : ''}`}>
            {bullet && <span aria-hidden className={BULLET} />}
            <span>{bullet ? t.slice(2) : t}</span>
          </span>
        )
      })}
    </motion.span>
  )
}

/** 서버가 내용 없음을 '없음' 같은 말로 줄 때가 있어 그 줄은 빼고 보여 준다 */
const isEmpty = (v: string) => !v.trim() || /^(없음|없습니다|해당 없음)\.?$/.test(v.trim())

/** 페리의 피드백: 한 줄 평가 + 형광펜 상자. 형광펜이 0개여도 같은 화면 (짚을 곳이 없으면 칠만 없다) */
function Feedback({ attempt, sweep = false }: { attempt: Answer; sweep?: boolean }) {
  const d = attempt.feedback
  if (!d) return <p className="shimmer-text text-[14px] font-medium">불러오는 중입니다.</p>
  return <MarkedFeedback answer={attempt.answer} summary={d.summary} marks={validMarks(attempt.answer, d.highlights)} guide={d.guide} followUps={d.followUps} score={d.score} sweep={sweep} />
}

type Caret = 'summary' | 'guide' | 'followUps' | null
type LiveView = Parts & { caret: Caret; wait: boolean; mark: boolean }

/** 지금까지 온 조각을 덜 끝난 JSON으로 읽어 칸별 글로. ready: 한 줄 평이 끝났다(다음 칸 키가 보였다) */
function feedbackParts(text: string): Parts & { ready: boolean } {
  const raw = parsePartialJson(text) as { summary?: unknown; comments?: unknown; guide?: unknown; followUps?: unknown } | undefined
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  return {
    summary: str(raw?.summary),
    guide: str(raw?.guide),
    followUps: Array.isArray(raw?.followUps) ? raw.followUps.map(str).filter(Boolean) : [],
    ready: raw?.comments !== undefined || raw?.guide !== undefined,
  }
}

/** 칸에 본문이 생겼는지: '-'·'예)'만 온 줄은 본문이 아니고, '없음' 같은 말도 칸을 열지 않는다 */
const hasBody = (g: string) =>
  !isEmpty(g) && g.split('\n').some((l) => l.trim().replace(/^(?:-\s*|\d+\.\s*)/, '').replace(/^\(?예시?[):]?\s*/, '').trim() !== '')

/** 앞에서 n글자만 보이는 상태: 커서는 지금 쓰는 칸 끝(active일 때만), mark는 한 줄 평을 다 보여 줘서 '짚어 봤어요' 칸을 열 때, wait는 그 칸에서 짚을 부분을 고르는 구간 */
function liveView(parts: Parts & { ready: boolean }, n: number, active: boolean): LiveView {
  const s = slice(parts, n)
  const guide = hasBody(s.guide) ? s.guide : ''
  const mark = parts.ready && !!s.summary && s.summary === parts.summary
  const caret: Caret = !active ? null : s.followUps.length ? 'followUps' : guide ? 'guide' : s.summary && !mark ? 'summary' : null
  const wait = active && mark && !guide && !s.followUps.length
  return { summary: s.summary, guide, followUps: s.followUps, caret, wait, mark }
}

/**
 * 만들어지는 중인 피드백: 위에서 정한 만큼의 글자를 같은 카드에 채워 간다. 아직 보여 줄 게 없으면 단계 문구.
 * 형광펜은 서버가 위치를 확정한 뒤(done)에만 칠한다. 글자를 다 보여 준 다음 확정 피드백으로 바뀌고, 그때 펜으로 긋듯 한 번 칠해진다(sweep)
 */
function LiveFeedback({ answer, view }: { answer: string; view: LiveView }) {
  return <MarkedFeedback answer={answer} summary={view.summary} marks={[]} guide={view.guide} followUps={view.followUps} live={view} />
}

/** 글을 쓰는 중임을 알리는 깜빡이는 세로 막대 (글자 색) */
function Caret() {
  return <span aria-hidden className="caret" />
}

/** 총평과 답변의 핵심 내용을 넓은 화면에서 함께 읽는다. */
function MarkedFeedback({ answer, summary, marks, guide, followUps, sweep = false, live, score }: { score?: number; answer: string; summary: string; marks: Highlight[]; guide: string; followUps: string[]; sweep?: boolean; live?: LiveView }) {
  const reduceMotion = useReducedMotion()
  const hasGuide = !isEmpty(guide)
  return (
    <div className="@container space-y-4 text-[13px] leading-6 text-[#191f28]">
      <section aria-label="종합 평가">
        <div className="grid items-stretch gap-4 sm:grid-cols-[156px_minmax(0,1fr)]">
          <section aria-label={score === undefined ? '면접 점수 미제공' : `면접 점수 100점 만점에 ${score}점`} className={`${CARD_BOX} soft-gloss-card relative flex items-center justify-center p-5 sm:p-0`}>
            <div role={score === undefined ? undefined : 'meter'} aria-label={score === undefined ? '점수 없음' : '면접 점수'} aria-valuemin={score === undefined ? undefined : 0} aria-valuemax={score === undefined ? undefined : 100} aria-valuenow={score} className="w-32 max-w-full sm:absolute sm:inset-4 sm:w-auto">
              <svg viewBox="0 0 144 144" className="block w-full sm:h-full" aria-hidden>
                <circle cx="72" cy="72" r="48" fill="none" stroke="#dce6f5" strokeWidth="24" />
                {score !== undefined && <motion.circle cx="72" cy="72" r="48" transform="rotate(-90 72 72)" fill="none" stroke="#7da8e5" strokeOpacity={score > 0 ? 1 : 0} strokeWidth="24" strokeLinecap="round" strokeDasharray={Math.PI * 96} initial={reduceMotion ? false : { strokeDashoffset: Math.PI * 96 }} animate={{ strokeDashoffset: score >= 100 ? 0 : Math.max(36, Math.PI * 96 * (1 - score / 100)) }} transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.22, 1, 0.36, 1] }} />}
                <text x="72" y="72" textAnchor="middle" dominantBaseline="central" className="fill-[#191f28] text-[20px] font-bold tabular-nums">{score ?? '—'}</text>
              </svg>
            </div>
          </section>
          <section className={`${CARD_BOX} soft-gloss-card min-w-0 p-6 sm:p-7`}>
            <h3 className="flex items-center gap-2.5 text-[15px] font-semibold text-paper">
              <svg viewBox="0 0 24 24" fill="none" className="size-6 shrink-0 text-[#7da8e8]" aria-hidden>
                <path d="m10 2 2.3 5.7L18 10l-5.7 2.3L10 18l-2.3-5.7L2 10l5.7-2.3L10 2Z" fill="currentColor" />
                <path d="m19 14 1.4 3.6L24 19l-3.6 1.4L19 24l-1.4-3.6L14 19l3.6-1.4L19 14Z" fill="currentColor" opacity="0.6" />
              </svg>
              총평
            </h3>
            <div className="mt-4">{summary ? <p className="text-[13px] leading-7 font-normal break-keep text-[#191f28]">{summary}{live?.caret === 'summary' && <Caret />}</p> : <Thinking />}</div>
          </section>
        </div>
      </section>

      <section aria-labelledby="answer-feedback-title" className="pt-6">
        <h2 id="answer-feedback-title" className="mb-4 px-1 text-[18px] leading-7 font-bold tracking-[-0.02em] text-paper">답변 평가</h2>
        <div className="min-w-0 space-y-4">
          <section data-mark-box className={`${CARD_BOX} min-w-0 p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={CARD_TITLE}>
                <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#414b57]" fill="currentColor" aria-hidden><path d="M6 3a4 4 0 0 0-4 4v7a4 4 0 0 0 4 4h1v3a1 1 0 0 0 1.6.8L13.67 18H18a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H6Z" /></svg>
                내 답변
              </h3>
              {marks.length > 0 && <span className="flex items-center gap-1.5 text-[11px] text-mute"><span aria-hidden className="h-2.5 w-4" style={marker(MARK.alpha)} />{MARK.label}</span>}
            </div>
            <p className="mt-3 leading-7 whitespace-pre-wrap"><Marked text={answer} marks={marks} sweep={sweep} /></p>
          </section>
          {(hasGuide || followUps.length > 0) && <div className={`grid min-w-0 items-start gap-4 ${hasGuide && followUps.length > 0 ? '@min-[800px]:grid-cols-2' : ''}`}>
            {hasGuide && <section className={`${CARD_BOX} min-w-0 p-5`}>
              <h3 className={CARD_TITLE}>
                <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#414b57]" fill="currentColor" aria-hidden><path d="m16.6 3.4 4 4 1-1a2.83 2.83 0 0 0-4-4l-1 1ZM15.2 4.8 3.7 16.3a2 2 0 0 0-.5.9L2 22l4.8-1.2a2 2 0 0 0 .9-.5L19.2 8.8l-4-4Z" /></svg>
                개선 방향
              </h3>
              <GuideSteps guide={guide} caret={live?.caret === 'guide'} />
            </section>}
            {followUps.length > 0 && <section className={`${CARD_BOX} min-w-0 p-5`}>
              <h3 className={CARD_TITLE}>
                <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-[#414b57]" fill="currentColor" aria-hidden><path d="M5 3a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h3v3a1 1 0 0 0 1.6.8L14.67 18H19a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3H5Zm2 5h10v2H7V8Zm0 4h7v2H7v-2Z" /></svg>
                꼬리 질문
              </h3>
              <ul className="mt-3 space-y-2">
                {followUps.map((question, i) => <li key={i} className="flex gap-2.5"><span aria-hidden className={BULLET} /><span>{question.replace(/^(?:[-•]\s*|\d+[.)]\s*)/, '')}{live?.caret === 'followUps' && i === followUps.length - 1 && <Caret />}</span></li>)}
              </ul>
            </section>}
          </div>}
        </div>
      </section>
    </div>
  )
}


/**
 * 다음 답변 방향: 줄마다 불릿 하나. 예시 문장은 그 아래 줄에 옅게 "예) …"로 보여 준다.
 * "- …" 불릿과 예전 "1. 정의: …" 형식을 모두 받아, 앞의 표시와 단계 이름은 떼고 보여 준다
 */
function GuideSteps({ guide, caret = false }: { guide: string; caret?: boolean }) {
  // 줄마다 불릿 하나. "예)"로 시작하는 줄(또는 줄 안의 "예)" · 예전 "예시)" "예:")은 바로 앞 불릿의 예시로 붙인다
  const lines: { todo: string; example: string | null }[] = []
  for (const raw of guide.split('\n')) {
    const line = raw.trim().replace(/^(?:-\s+|\d+\.\s*(?:[^:]{1,20}:\s*)?)/, '')
    if (!line || /^(?:-|예시?\)?)$/.test(line)) continue // 글이 오는 중이라 표시만 온 줄은 건너뛴다
    const own = line.match(/^(?:예시?\)|\(?예:)\s*(.+?)\)?$/)
    if (own && lines.length > 0) {
      lines[lines.length - 1].example = own[1]
      continue
    }
    const inline = line.match(/^(.*?)\s*(?:예시?\)|\(?예:)\s*(.+?)\)?$/)
    lines.push(inline && inline[1] ? { todo: inline[1], example: inline[2] } : { todo: line, example: null })
  }
  return (
    <ul className={`${CARD_BODY} space-y-3`}>
      {lines.map((l, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden className={BULLET} />
          <span className="min-w-0">
            {l.todo}
            {caret && !l.example && i === lines.length - 1 && <Caret />}
            {/* 예시가 길어 줄이 바뀌면 "예)" 아래가 아니라 예시 글 시작점에 맞춰 이어진다 */}
            {l.example && (
              <span className="mt-1 flex gap-1 text-[12px] leading-normal text-mute">
                <span className="shrink-0">예)</span>
                <span className="min-w-0">
                  {l.example.replace(/^"|"$/g, '')}
                  {caret && i === lines.length - 1 && <Caret />}
                </span>
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** 화상 리포트와 같은 흰 카드 질감. */
const CARD_BOX = 'video-report-card rounded-2xl border'
const CARD_TITLE = 'flex min-h-5 items-center gap-2 text-[13px] leading-5 font-semibold text-paper'
const CARD_BODY = 'mt-3'
const BULLET = 'mt-[10px] size-1 shrink-0 rounded-full bg-[#a5afbd]'

/** 첫 총평이 도착할 때까지 고정 문구와 작은 스피너를 보여 준다. */
function Thinking() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-7 items-center gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4 shrink-0 text-toss">
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1.75" />
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="12 48" className="origin-center animate-spin [animation-duration:1.2s] motion-reduce:animate-none" />
      </svg>
      <span className="text-[13px] leading-7 font-normal text-mute">답변을 분석하고 있어요.</span>
    </div>
  )
}

/** 넓은 답변 작성 영역. Ctrl/⌘ + Enter로 제출한다. */
function AnswerInput({ value, onChange, onSubmit, sending, first }: { value: string; onChange: (v: string) => void; onSubmit: (e?: FormEvent) => void; sending: boolean; first: boolean }) {
  const speech = useSpeechInput(onChange)
  const recording = speech.status !== 'idle'
  const textarea = useRef<HTMLTextAreaElement>(null)
  const canSend = Boolean(value.trim()) && !sending && !recording
  useLayoutEffect(() => {
    if (recording && textarea.current) textarea.current.scrollTop = textarea.current.scrollHeight
  }, [value, recording])

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) onSubmit(event)
      }}
      className="w-full"
    >
      <textarea
        ref={textarea}
        aria-describedby="speech-input-status"
        rows={12}
        aria-label="답변"
        placeholder={first ? '답변을 작성해 주세요.' : '더 나은 답변으로 다시 답해 보세요.'}
        value={value}
        readOnly={sending || recording}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSend) {
            e.preventDefault()
            onSubmit()
          }
        }}
        className="thin-scroll block h-[clamp(360px,52svh,640px)] min-h-[360px] w-full resize-none rounded-xl border border-[#e3e7ed] bg-white p-5 text-[16px] leading-7 text-paper outline-none placeholder:text-dim sm:p-6 sm:text-[14px]"
      />
      <div className="mt-3 flex items-center justify-between gap-3 px-1">
        <span className="text-[12px] text-mute tabular-nums">{value.trim().length}자</span>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => recording ? speech.stop() : speech.start(value)} disabled={sending || speech.status === 'stopping'} aria-label={recording ? '음성 입력 중지' : '마이크로 답변 입력'} aria-pressed={recording} aria-describedby="speech-input-status" className={`grid size-9 cursor-pointer place-items-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-toss/40 disabled:cursor-not-allowed disabled:opacity-40 ${recording ? 'text-toss' : 'text-soft hover:text-paper'}`}>
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></svg>
          </button>
          <button type="submit" disabled={!canSend} className="h-9 cursor-pointer rounded-lg bg-toss px-4 text-[12px] font-semibold text-white transition-colors hover:bg-toss-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-toss disabled:cursor-not-allowed disabled:opacity-30">답변 보내기</button>
        </div>
      </div>
      <div id="speech-input-status" role="status" aria-live="polite" aria-atomic="true" className={speech.error ? 'mt-2 px-1 text-[12px] text-mute' : 'sr-only'}>{speech.error || (recording ? speech.status === 'starting' ? '마이크 연결 중' : speech.status === 'stopping' ? '입력 마무리 중' : '듣고 있어요' : '')}</div>
    </form>
  )
}
