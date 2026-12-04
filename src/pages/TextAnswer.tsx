import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { type CSSProperties, type FormEvent, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import periFace from '../assets/brand/peri-seated.webp'
import { useSpeechInput } from '../components/useSpeechInput'
import { ApiError } from '../lib/api'
import { parsePartialJson } from '../lib/partialJson'
import { type Answer, fetchAnswers, fetchQuestion, type Highlight, type QuestionDetail, submitAnswer } from '../lib/questionApi'
import { type Parts, size, slice, useTyped } from '../lib/useTyped'
import { useAnswerOutlet } from './AnswerList'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * 텍스트 면접 상세 (ChatGPT식 대화): 사이드바(AnswerList) 오른쪽에 뜬다. 화면 틀(AppShell)은 사이드바 쪽이 그린다.
 * 페리(면접관)가 질문을 건네고 → 내 답변(오른쪽 말풍선) → 페리의 피드백(왼쪽 메시지: 한 줄 평가 · 내 답변 형광펜 · 이렇게도 쓸 수 있어요) → 다시 답변 … 순서로 쌓인다.
 * 입력창은 화면 바닥에 붙어 있다. 보내면 내 말풍선이 바로 붙고, 페리가 살펴보는 동안 '…'가 보이다가 피드백으로 바뀐다.
 * 질문·답변 기록·답변 상세·제출 모두 interview-service API. 기록은 목록만 오므로, 들어올 때 각 답변의 피드백을 받아 채운다.
 */
export default function TextAnswer() {
  const { id = '' } = useParams()
  // 마지막으로 불러온 질문. undefined = 아직 없음(처음), null = 없거나 실패 → 목록으로
  // 다른 질문으로 옮기는 동안에도 비우지 않고 그대로 둔다 (빈 화면 · 뼈대 깜빡임 없이 이어지게)
  const [data, setData] = useState<{ record: QuestionDetail; answers: Answer[] } | null>()
  // 지금 주소의 질문을 받는 중인지 (받는 동안 이전 화면을 살짝 흐리게), 0.3초가 넘었는지 (넘으면 뼈대)
  const [loading, setLoading] = useState(false)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    let alive = true // 빠르게 다른 질문으로 옮기면 늦게 온 이전 질문 응답은 버린다
    setLoading(true)
    setSlow(false)
    const late = window.setTimeout(() => alive && setSlow(true), 300)
    // 질문과 답변 목록을 동시에 받는다 (차례로 받으면 기다림이 한 단계 더 늘어난다). 답변 목록이 실패하면 빈 목록으로
    Promise.all([fetchQuestion(id), fetchAnswers(id).catch(() => [])]).then(
      ([record, answers]) => {
        if (!alive) return
        setData({ record, answers })
        setLoading(false)
      },
      () => alive && setData(null),
    )
    return () => {
      alive = false
      window.clearTimeout(late)
    }
  }, [id])
  if (data === null) return <Navigate to="/app/answer" replace />
  // 뼈대는 처음 들어올 때(이전 화면이 없을 때)와 0.3초 넘게 걸릴 때만
  if (!data || (loading && slow)) return <AnswerSkeleton />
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
      <AnswerDoc record={data.record} initial={data.answers} />
    </motion.div>
  )
}

/** 질문을 불러오는 동안의 뼈대: 실제 화면처럼 위에 페리 질문, 아래 오른쪽에 내 답변 말풍선 자리 */
function AnswerSkeleton() {
  return (
    <div aria-busy="true" aria-label="질문을 불러오는 중" className="mx-auto max-w-[860px] animate-pulse pt-2 lg:pt-10">
      <div className="flex gap-3">
        <div className="h-9 w-9 shrink-0 rounded-full bg-tint/[0.06]" />
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="h-3 w-10 rounded bg-tint/[0.06]" />
          <div className="h-5 w-[85%] rounded-md bg-tint/[0.06]" />
          <div className="h-5 w-[45%] rounded-md bg-tint/[0.06]" />
        </div>
      </div>
      <div className="mt-10 flex justify-end">
        <div className="h-16 w-[55%] rounded-[20px] rounded-br-md bg-toss/[0.06]" />
      </div>
    </div>
  )
}

function AnswerDoc({ record, initial }: { record: QuestionDetail; initial: Answer[] }) {
  const { refresh, collapsed } = useAnswerOutlet()
  // 시험용: 주소 끝에 ?nav=b 를 붙이면 상단 차수 표시 대신 피드백 끝의 '이전 · 다음 답변'으로 넘긴다
  const [params] = useSearchParams()
  const navB = params.get('nav') === 'b'
  // 이 질문에 쓴 답변들 (오래된 순)
  const [attempts, setAttempts] = useState<Answer[]>(initial)
  const [draft, setDraft] = useState('')
  // 입력창은 평소엔 접혀 있고(오른쪽 아래 '답변하기' 버튼), 누르면 펼쳐진다. 질문이 바뀌면 이 화면이 새로 그려져 다시 접힌다. draft는 접어도 유지
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const dock = useRef<HTMLDivElement>(null)
  const [dockH, setDockH] = useState(0) // 펼친 입력 영역의 높이 (본문 맨 아래 여백으로 쓴다)
  useEffect(() => {
    if (!open) return
    const el = dock.current
    if (!el) return
    el.querySelector('textarea')?.focus() // 펼칠 때 바로 쓸 수 있게
    const ro = new ResizeObserver(() => setDockH(Math.round(el.getBoundingClientRect().height)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [open])
  // 보내는 중인 답변 (페리가 살펴보는 동안 내 말풍선으로 먼저 보여 준다)
  const [pending, setPending] = useState<string | null>(null)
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
  const showAttemptNav = !navB && attemptCount > 0
  const last = attempts.length - 1
  // 지금 화면에 보이는 차수 (화면 위쪽 1/3 지점을 지나는 블록). 위 막대의 파란 칸
  const [cur, setCur] = useState(Math.max(last, 0))
  // 내려서 질문이 위에 붙으면 막대를 헤더 아래로 조금 내린다 (맨 위에서는 원래 자리)
  const [stuck, setStuck] = useState(false)
  // 본문이 위에 고정된 질문 아래로 들어가면, 그 지점부터 서서히 투명해지게 한다 (덮개·흐림 없이 글자 자체가 사라짐).
  // 질문 높이(한 줄/두 줄)와 스크롤 위치에 따라 사라지는 지점이 달라서, 스크롤·크기 변화 때마다 질문 아래 끝을 재서 마스크를 맞춘다
  const head = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fit = () => {
      if (!head.current || !body.current) return
      const y = head.current.getBoundingClientRect().bottom - body.current.getBoundingClientRect().top
      body.current.style.maskImage = y > 0 ? `linear-gradient(to bottom, transparent ${y + 4}px, #000 ${y + 36}px)` : ''
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (head.current) ro.observe(head.current)
    window.addEventListener('scroll', fit, { passive: true })
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
    }
  }, [])
  // 차수 블록들: 한 대화로 이어 보여 주고, 막대·키보드는 그 블록으로 스크롤한다. 위에 고정된 질문 영역 바로 아래에 맞춘다
  const blocks = useRef<(HTMLElement | null)[]>([])
  const stuckBottom = () => (head.current ? parseFloat(getComputedStyle(head.current).top) + head.current.offsetHeight : 0)
  const scrollTo = (i: number, behavior: ScrollBehavior) => {
    const el = blocks.current[i]
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stuckBottom(), behavior })
  }
  const go = (i: number) => scrollTo(i, 'smooth')
  useEffect(() => {
    const onScroll = () => {
      const line = Math.max(window.innerHeight / 3, stuckBottom() + 1)
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      let k = 0
      blocks.current.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= line) k = i
      })
      setCur(atEnd ? attemptCount - 1 : k)
      setStuck(window.scrollY > 8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [attemptCount])

  // 처음 열 때(새로고침 포함): 맨 위에서 시작. 브라우저가 이전 스크롤 위치를 되살리지 않게 한다
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  // 새 답변을 보내면 새 블록으로 부드럽게
  useEffect(() => {
    if (pending !== null) go(attempts.length)
  }, [pending])

  // 키보드 ← → 로도 넘긴다 (글을 쓰는 중에는 무시)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (pending || t.closest('input, textarea, [contenteditable="true"]')) return
      if (e.key === 'ArrowLeft' && cur > 0) go(cur - 1)
      if (e.key === 'ArrowRight' && cur < attempts.length - 1) go(cur + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // 새 피드백 알림: 피드백이 도착했는데 그 시작(요약 칸)이 위 고정 질문 아래로 화면 밖이면 '새 피드백 보기' 버튼을 보인다. 자동으로 스크롤하지는 않는다
  const [watching, setWatching] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const latestFeedback = () => {
    const all = body.current?.querySelectorAll<HTMLElement>('[data-fb-top]')
    return all?.length ? all[all.length - 1] : null
  }
  useEffect(() => {
    if (!watching) return
    const el = latestFeedback()
    if (!el) return
    // 위에 고정된 질문 영역이 가린 만큼은 화면 밖으로 본다. 한 번 보이면 그 뒤로는 다시 띄우지 않는다
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShowNew(false)
          setWatching(false)
        } else setShowNew(true)
      },
      { rootMargin: `-${Math.round(stuckBottom())}px 0px 0px 0px` },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [watching, attempts.length])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const text = draft.trim()
    if (!text || pending) return
    setPending(text)
    setOpen(false) // 보내면 접는다
    setWatching(false)
    setShowNew(false)
    setDraft('')
    setSubmitError(null)
    setLive('')
    setDoneId(null)
    const send = submitAnswer(record.id, text, (chunk) => setLive((prev) => prev + chunk))
    send
      .then((a) => {
        setAttempts((prev) => [...prev, a])
        setFresh(a.id)
        setDoneId(a.id)
        setWatching(true) // 새 피드백이 도착했다
        refresh() // 사이드바의 답변 완료 표시를 새로
      })
      .catch((err) => {
        setDraft(text) // 실패하면 쓴 글을 입력창에 돌려준다
        setSubmitError(err instanceof ApiError ? err.message : '답변을 보내지 못했어요. 다시 시도해 주세요.')
      })
      .finally(() => setPending(null))
  }

  return (
    // 읽기 좋은 폭(최대 860px)으로 가운데 둔다. 화면 높이만큼 채워서 입력창이 늘 화면 맨 아래에 온다
    <div className="mx-auto flex min-h-[calc(100svh-7.5rem)] max-w-[860px] flex-col">
      {/* 위: (좁은 화면만) 목록으로 + 날짜·분류. 넓은 화면에서는 사이드바를 접어도 보이지 않는다 */}
      <div className="mb-2 flex items-center gap-3 lg:hidden">
        <Link
          to="/app/answer"
          aria-label="목록으로"
          className="-ml-2 grid h-9 w-9 place-items-center rounded-full text-soft transition-colors hover:text-paper lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <p className="text-[13px] text-mute">
          {record.date} · <span className="font-semibold text-toss">{record.tag}</span>
        </p>
      </div>

      {/* 위에 고정: 페리가 건네는 질문. 바탕색은 깔지 않아 판의 빛이 그대로 보인다.
          기본 화면에서는 차수 버튼 표시 여부와 관계없이 질문 위치를 맞춘다.
          스크롤해서 본문이 밑으로 지나가면 본문 쪽이 이 칸 아래 끝에서 서서히 투명해진다 (위 head · body 마스크) */}
      <div ref={head} className={`sticky z-[5] -mx-1 px-1 pt-2 pb-3 ${navB ? 'top-[60px] lg:pt-6' : 'top-[112px] lg:top-[60px] lg:pt-10'}`}>
        {showAttemptNav && (
          <nav aria-label="답변 차수" className={`absolute right-1 -top-1 flex items-center transition-[top] duration-200 ${stuck ? 'lg:top-3' : 'lg:-top-6'}`}>
            {Array.from({ length: attemptCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                disabled={attemptCount === 1}
                aria-label={`${i + 1}차 답변`}
                aria-current={i === cur ? 'true' : undefined}
                data-on={i === cur}
                className="group grid h-11 w-8 place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-toss disabled:pointer-events-none"
              >
                {/* 올리면 막대가 살짝 길고 진해진다 */}
                <span className="h-[5px] w-6 rounded-full bg-tint/20 transition-[width,background-color] duration-200 group-hover:w-7 group-hover:bg-tint/40 group-focus-visible:w-7 group-data-[on=true]:bg-toss group-data-[on=true]:group-hover:bg-toss-hover" />
              </button>
            ))}
          </nav>
        )}
        <PeriMessage>
          <h1 className="text-[clamp(18px,1.7vw,21px)] leading-snug font-semibold tracking-tight text-paper">{record.question}</h1>
        </PeriMessage>
      </div>

      {/* 대화 전체: 차수마다 내 답변 → 페리 피드백을 위에서 아래로 이어 쌓는다. 위 차수 막대를 누르면 그 차수로 스크롤 */}
      <div ref={body} className={`flex-1 overflow-x-clip pt-7 ${attempts.length === 0 && pending === null ? 'flex flex-col' : ''}`}>
        {/* 아직 답변이 없을 때: 빈 화면 대신 짧은 안내. 질문과 입력창 사이 빈 곳의 가운데에 둔다 */}
        {attempts.length === 0 && pending === null && (
          <div className="my-auto pl-12 text-center text-[14px] leading-relaxed text-mute">
            <p className="font-medium text-sub">정답은 없어요. 떠오르는 대로 답해 보세요.</p>
            <p className="mt-1">답을 보내면 페리가 잘한 점과 고칠 점을 짚고, 다듬은 예시를 보여 드려요. 몇 번이든 다시 답할 수 있어요.</p>
          </div>
        )}
        {attempts.map((a, i) => (
          <section
            key={a.id}
            ref={(el) => {
              blocks.current[i] = el
            }}
            className={`space-y-6 ${i > 0 ? 'mt-14' : ''}`}
          >
            {/* 피드백이 아래에 내 답변을 다시 보여 주므로 말풍선은 2줄로 접는다. 방금 쓴 답변은 다음 답변을 보내기 전까지 펼쳐 두어, 글자를 보여 주는 중에도 화면이 움직이지 않게 한다 */}
            <MyMessage collapsible={a.id !== fresh || pending !== null} lines={a.feedback ? 2 : 3} meta={a.id === typing ? '방금' : longDate(a.date)}>
              {a.answer}
            </MyMessage>
            <PeriMessage>
              {a.id === typing ? <LiveFeedback answer={a.answer} view={view} /> : <Feedback attempt={a} open={i === attempts.length - 1 && pending === null} sweep={a.id === fresh && i === attempts.length - 1 && pending === null} />}
            </PeriMessage>
            {navB && attempts.length > 1 && <AttemptNav attempts={attempts} cur={i} go={go} />}
          </section>
        ))}
        {pending !== null && (
          <section
            ref={(el) => {
              blocks.current[attempts.length] = el
            }}
            className={`space-y-6 ${attempts.length > 0 ? 'mt-14' : ''}`}
          >
            <MyMessage meta="방금">{pending}</MyMessage>
            <PeriMessage>
              <LiveFeedback answer={pending} view={view} />
            </PeriMessage>
          </section>
        )}
      </div>

      {/* 입력창: 접힘이 기본. 펼치면 화면 바닥에 붙는다(위쪽은 바탕색으로 서서히 가려 대화가 입력창 뒤로 스며들게). 되돌리려면 이 블록과 아래 런처(createPortal)를 지우고 ChatInput만 sticky 영역에 다시 둔다. 아래·오른쪽 여백은 고정 런처(48px)가 마이크·전송 버튼을 가리지 않게 비워 둔 것 */}
      {/* 입력 영역은 스크롤과 무관하게 늘 화면 바닥에 붙도록 fixed로 body에 그린다(sticky는 감싼 칸 안에서만 붙어서 내용이 짧거나 끝까지 내리면 떨어진다). 가로 여백은 AnswerList 본문(main)과 같다 */}
      {createPortal(
        <div
          data-theme="light"
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 px-[var(--gutter)] lg:pr-10 lg:transition-[padding] lg:duration-300 motion-reduce:transition-none ${collapsed ? 'lg:pl-10' : 'lg:pl-[328px]'}`}
        >
          <div className="mx-auto max-w-[860px]">
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  key="input"
                  id="answer-input"
                  ref={dock}
                  onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
                  className="pointer-events-auto bg-gradient-to-t from-ink via-ink to-transparent pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] pl-12 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:max-xl:pr-[72px]"
                >
                  {submitError && <p role="alert" className="mb-2 px-1 text-[13px] text-[#e5484d]">{submitError}</p>}
                  <ChatInput value={draft} onChange={setDraft} onSubmit={submit} sending={pending !== null} first={attempts.length === 0} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>,
        document.body,
      )}
      {/* 본문 맨 아래 여백: 펼쳤을 때는 입력 영역 높이만큼(확대해도 따라간다), 접혔을 때는 런처가 마지막 줄을 가리지 않게 88px */}
      <div aria-hidden className={open ? undefined : 'h-[88px]'} style={open ? { height: dockH } : undefined} />
      {/* 열기/닫기 토글 런처: 접힘·펼침 모두 같은 자리·크기로 화면 우측 하단에 고정. 조상의 transform에 갇히지 않게 body에 그린다(색 토큰용 data-theme을 붙임) */}
      {createPortal(
        <div data-theme="light" className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 flex flex-col items-end gap-[18px] sm:right-6 sm:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {!open && submitError && <p role="alert" className="max-w-[280px] rounded-lg bg-card px-3 py-2 text-right text-[13px] text-[#e5484d] shadow-card">{submitError}</p>}
          {/* 새 피드백 보기: 런처 바로 위. 누르면 새 피드백 시작 칸으로 스크롤 */}
          <AnimatePresence>
            {showNew && !open && (
              <motion.button
                type="button"
                onClick={() => {
                  latestFeedback()?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
                  setShowNew(false)
                  setWatching(false)
                }}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: reduce ? 0 : 0.15 }}
                className="flex h-9 items-center gap-1 rounded-full bg-card px-3.5 text-[13px] font-medium text-paper shadow-card transition-colors outline-none hover:text-toss focus-visible:ring-2 focus-visible:ring-toss/40"
              >
                새 피드백 보기
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
              </motion.button>
            )}
          </AnimatePresence>
          <button
            type="button"
            disabled={!open && pending !== null}
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? '답변 입력창 접기' : '답변 입력창 열기'}
            aria-expanded={open}
            aria-controls="answer-input"
            className={`grid h-12 w-12 place-items-center rounded-full transition-[background-color,transform,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-toss/40 focus-visible:ring-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
              open ? 'bg-[#eef1f5] text-soft shadow-[0_6px_16px_-8px_rgba(16,24,40,0.25)] hover:bg-[#e3e8ef]' : 'bg-toss text-white shadow-[0_10px_24px_-10px_rgba(49,130,246,0.6)] hover:bg-toss-hover'
            }`}
          >
            {/* 연필 ⇄ × : 짧게 돌며 바뀐다 (버튼은 그대로) */}
            <AnimatePresence initial={false} mode="wait">
              <motion.svg
                key={open ? 'close' : 'open'}
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={open ? 2 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.15 }}
              >
                <path d={open ? 'M6 6l12 12M18 6 6 18' : 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4'} />
              </motion.svg>
            </AnimatePresence>
          </button>
        </div>,
        document.body,
      )}
    </div>
  )
}

/**
 * (시험용 B안) 피드백 끝의 '이전 · 다음 답변' 두 칸. 읽고 난 자리에서 바로 넘긴다.
 * 칸마다 방향 · 차수가 보이고, 칸 전체가 누르는 영역이다. 커서를 올리면 테두리와 글자만 진해진다
 */
function AttemptNav({ attempts, cur, go }: { attempts: Answer[]; cur: number; go: (i: number) => void }) {
  const cell = (i: number, side: 'prev' | 'next') => {
    const a = attempts[i]
    if (!a) return <span />
    return (
      <button
        type="button"
        onClick={() => go(i)}
        className={`group flex items-center gap-3 rounded-2xl border border-line px-4 py-3 transition-colors hover:border-tint/25 ${side === 'next' ? 'flex-row-reverse text-right' : 'text-left'}`}
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-sub transition-colors group-hover:text-paper" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={side === 'prev' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] text-mute">{side === 'prev' ? '이전 답변' : '다음 답변'}</span>
          <span className="mt-0.5 block text-[14px] font-semibold text-sub transition-colors group-hover:text-paper">
            {i + 1}차
          </span>
        </span>
      </button>
    )
  }
  return (
    <nav aria-label="답변 차수" className="grid grid-cols-2 gap-3 pt-2 pl-12">
      {cell(cur - 1, 'prev')}
      {cell(cur + 1, 'next')}
    </nav>
  )
}

/** 페리(면접관) 메시지: 왼쪽에 페리 얼굴, 오른쪽에 내용 */
function PeriMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <img src={periFace} alt="" draggable={false} className="h-9 w-9 shrink-0 object-contain" />
      <div className="min-w-0 flex-1 pt-1">
        <p className="mb-1.5 text-[12px] font-semibold text-mute">페리</p>
        {children}
      </div>
    </div>
  )
}

/**
 * 내 답변: 오른쪽 옅은 파랑 말풍선 + 아래 오른쪽 끝에 날짜.
 * collapsible이면 처음엔 앞 lines줄 높이만 보이고(기본 3줄), 그보다 길 때만 말풍선 안 오른쪽 아래에 '더 보기'가 생긴다. 누르면 높이가 부드럽게 늘어난다
 */
function MyMessage({ meta, collapsible = false, lines = 3, children }: { meta: string; collapsible?: boolean; lines?: 2 | 3; children: string }) {
  const [expanded, setExpanded] = useState<boolean | null>(null)
  const open = expanded ?? !collapsible
  // 접었을 때 높이(lines줄)와, 글이 그보다 긴지 (길 때만 접고 펼치기 버튼을 둔다)
  const box = useRef<HTMLDivElement>(null)
  const [foldH, setFoldH] = useState(0)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !collapsible) return
    const h = parseFloat(getComputedStyle(el).lineHeight) * lines
    setFoldH(h)
    setLong(el.scrollHeight > h + 1)
  }, [children, collapsible, lines])
  const folded = collapsible && long && !open
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="max-w-[70%] rounded-[20px] rounded-br-md bg-toss/10 px-4 py-3 text-[14px] leading-relaxed text-paper">
        <motion.div
          initial={false}
          animate={{ height: folded ? foldH : 'auto' }}
          transition={{ duration: expanded === null ? 0 : 0.35, ease: EASE }}
          className={`overflow-hidden ${collapsible && expanded === null ? (lines === 2 ? 'max-h-[2lh]' : 'max-h-[3lh]') : ''}`}
        >
          <div ref={box} className="whitespace-pre-wrap">
            {children}
          </div>
        </motion.div>
        {long && (
          <div className="mt-1 text-right">
            <button type="button" onClick={() => setExpanded(!open)} aria-expanded={open} className="text-[12px] font-medium text-mute transition-colors hover:text-soft">
              {open ? '접기' : '더 보기'}
            </button>
          </div>
        )}
      </div>
      <p className="pr-2 text-[11px] text-mute tabular-nums">{meta}</p>
    </div>
  )
}

/* ───────── 형광펜 ───────── */

/**
 * 형광펜은 한 가지 색(연한 노랑): 파랑·연보라 위주인 화면 바탕과 섞이지 않고 한눈에 형광펜으로 읽히게.
 * 좋고 나쁨을 색으로 가르지 않고, 말풍선의 평가 글로 말한다. 평소 alpha, 올렸을 때 on 진하기
 */
const MARK = { label: '평가', rgb: '255,214,64', alpha: 0.38, on: 0.6 } as const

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
            {bullet && <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-tint/30" />}
            <span>{bullet ? t.slice(2) : t}</span>
          </span>
        )
      })}
    </motion.span>
  )
}

/** '11.21 (토)' → '11월 21일' */
const longDate = (d: string) => {
  const [m, day] = d.split(' ')[0].split('.')
  return `${Number(m)}월 ${Number(day)}일`
}

/** 서버가 내용 없음을 '없음' 같은 말로 줄 때가 있어 그 줄은 빼고 보여 준다 */
const isEmpty = (v: string) => !v.trim() || /^(없음|없습니다|해당 없음)\.?$/.test(v.trim())

/** 페리의 피드백: 한 줄 평가 + 형광펜 상자. 형광펜이 0개여도 같은 화면 (짚을 곳이 없으면 칠만 없다) */
function Feedback({ attempt, open, sweep = false }: { attempt: Answer; open: boolean; sweep?: boolean }) {
  const d = attempt.feedback
  if (!d) return <p className="shimmer-text text-[14px] font-medium">불러오는 중입니다.</p>
  return <MarkedFeedback answer={attempt.answer} summary={d.summary} marks={validMarks(attempt.answer, d.highlights)} guide={d.guide} followUps={d.followUps} open={open} sweep={sweep} key={open ? 'latest' : 'past'} />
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
  if (!view.summary && !view.guide && !view.followUps.length) return <Thinking />
  return <MarkedFeedback answer={answer} summary={view.summary} marks={[]} guide={view.guide} followUps={view.followUps} open live={view} />
}

/** 글을 쓰는 중임을 알리는 깜빡이는 세로 막대 (글자 색) */
function Caret() {
  return <span aria-hidden className="caret" />
}

/**
 * 형광펜 피드백 (새 구성): 한 줄 평가(제목 없이 16px 굵게) → 한 상자 안에 칸으로: 내 답변 인용(짚은 문장만 칠함, 설명은 형광펜에 올리거나 누르면 말풍선으로) → 이렇게도 쓸 수 있어요.
 * 점수는 없다 (답변 여부는 사이드바의 완료 표시로)
 */
function MarkedFeedback({ answer, summary, marks, guide, followUps, open, sweep = false, live }: { answer: string; summary: string; marks: Highlight[]; guide: string; followUps: string[]; open: boolean; sweep?: boolean; live?: LiveView }) {
  // 카드마다 접힘이 기본: 제목+요약만 보이고, '상세 보기'를 누르면 나머지 칸이 요약 아래로 펼쳐진다. 접으면 상세가 사라지면서 형광펜 말풍선 상태도 함께 정리된다
  // 가장 최근 피드백은 펼친 채로, 이전 차수는 요약만. 새 답변이 와서 이전 차수가 되면 key가 바뀌어 접힌 채로 다시 그린다
  const [expanded, setExpanded] = useState(open)
  const reduce = useReducedMotion()
  const detailId = useId()
  // 글을 쓰는 중에 새로 생기는 칸(다음 방향·꼬리 질문)만 펼치며 나타난다. 처음부터 있던 칸은 그대로 (아래 AnimatePresence initial={false})
  const unfold = (sec: number) =>
    ({
      initial: { height: 0, opacity: 0, overflow: 'hidden' },
      animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
      transition: { duration: reduce ? 0 : sec, ease: EASE },
    }) as const
  const toggle = (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={detailId}
      onClick={() => setExpanded((v) => !v)}
      className="flex items-center gap-0.5 text-[13px] font-normal text-mute transition-colors outline-none hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40"
    >
      {expanded ? '접기' : '상세 보기'}
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={expanded ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
      </svg>
    </button>
  )
  return (
    <div className="text-[15px] leading-relaxed text-paper">
      {/* 한 상자 안에서 칸만 나눈다 (옅은 구분선): 첫 느낌 → 내 답변(형광펜) → 다음 방향 → 꼬리 질문.
          제목은 칸마다 왼쪽 위, 내 답변 칸 오른쪽 위에는 색 뜻 */}
      <div className={`${CARD_BOX} divide-y divide-tint/[0.06] [&>*]:mx-4 [&>*]:px-0`}>
        <section data-fb-top className={`${CARD} scroll-mt-[190px]`}>
          <div className={CARD_HEAD}>
            <h3 className={CARD_TITLE}>들어 보니 이랬어요</h3>
            {toggle}
          </div>
          <p className={`${CARD_BODY} text-paper`}>
            {summary || <span className="shimmer-text">정리하는 중입니다.</span>}
            {live?.caret === 'summary' && <Caret />}
          </p>
        </section>
        <AnimatePresence initial={false}>
          {expanded && (
            // 높이 0↔auto: 요약 위는 그대로, 아래로만 늘어난다. 펼쳐진 뒤에는 overflow를 풀어 형광펜 말풍선이 잘리지 않게 한다
            <motion.div
              key="detail"
              id={detailId}
              initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
              animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
              exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
              transition={{ duration: reduce ? 0 : 0.2, ease: EASE }}
            >
              <div className="divide-y divide-tint/[0.06] [&>*]:mx-0 [&>*]:px-0">
                {/* 칸을 감싼 래퍼가 divide·mx 규칙의 대상이 되므로, 안쪽 칸의 좌우 패딩은 [&>*]:px-0으로 지운다 (안 그러면 세 칸 중 이 칸들만 안쪽으로 들어간다) */}
                <AnimatePresence initial={false}>
                  {(!live || live.mark) && (
                    <motion.div key="mark" {...unfold(0.4)} className="[&>*]:px-0">
                      <section data-mark-box className={CARD}>
                        <div className={CARD_HEAD}>
                          <h3 className={CARD_TITLE}>이 부분을 짚어 봤어요</h3>
                          <div className="flex items-center gap-3 text-[12px] text-mute">
                            {marks.length > 0 && (
                              <span className="flex items-center gap-1.5">
                                <span aria-hidden className="h-2.5 w-4" style={marker(MARK.alpha)} />
                                {MARK.label}
                              </span>
                            )}
                            <AnimatePresence initial={false}>
                              {live?.wait && (
                                <motion.span key="wait" exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.2 }} className="shimmer-text font-medium">
                                  짚을 부분을 찾는 중입니다.
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                        {/* 글을 쓰는 중에 처음 나타날 때만: 칸이 펼쳐진 뒤 내 답변이 위에서 아래로 드러난다 (--rv: 마스크 경계 위치) */}
                        <motion.p
                          initial={live ? { '--rv': 0 } : false}
                          animate={live ? { '--rv': 120 } : undefined}
                          transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 0.3, ease: 'easeOut' }}
                          className={`${CARD_BODY} whitespace-pre-wrap ${live ? 'reveal-mask' : ''}`}
                        >
                          <Marked text={answer} marks={marks} sweep={sweep} />
                        </motion.p>
                      </section>
                    </motion.div>
                  )}
                  {!isEmpty(guide) && (
                    <motion.div key="guide" {...unfold(0.25)} className="[&>*]:px-0">
                      <section className={CARD}>
                        <div className={CARD_HEAD}>
                          <h3 className={CARD_TITLE}>다음엔 이렇게 해 보세요</h3>
                        </div>
                        <GuideSteps guide={guide} caret={live?.caret === 'guide'} />
                      </section>
                    </motion.div>
                  )}
                  {followUps.length > 0 && (
                    <motion.div key="followUps" {...unfold(0.25)} className="[&>*]:px-0">
                      <section className={CARD}>
                        <div className={CARD_HEAD}>
                          <h3 className={CARD_TITLE}>이런 질문이 이어질 수 있어요</h3>
                        </div>
                        <ul className={`${CARD_BODY} space-y-1`}>
                          {followUps.map((q, i) => (
                            <li key={i} className="flex gap-2.5">
                              <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-tint/25" />
                              <span>
                                {q}
                                {live?.caret === 'followUps' && i === followUps.length - 1 && <Caret />}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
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
          <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-tint/25" />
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

/** 피드백 상자 바깥: 옅은 흰 바탕 + 1px 테두리만 (그림자는 입력창 전용이라 쓰지 않는다). 테두리는 ring 대신 border: 본문이 좌우를 잘라(overflow-x-clip) 바깥에 그리는 ring은 오른쪽이 잘린다. 칸 구분선은 좌우 여백만큼 안쪽에서 끝난다 */
const CARD_BOX = 'rounded-2xl border border-tint/[0.08] bg-white/60'
/** 상자 안 한 칸 */
const CARD = 'px-4 py-4 text-[14px] leading-relaxed text-soft'
/** 칸 제목: 파랑 (작은 글자라 읽히도록 한 단계 진한 하늘) */
const CARD_TITLE = 'text-[12px] font-semibold text-[#1c7ed6]'
/** 칸 제목 줄: 높이를 20px로 고정해, 오른쪽에 색 뜻이 있든 없든 본문 시작 위치가 같게 */
const CARD_HEAD = 'flex h-5 items-center justify-between gap-3'
/** 칸 본문: 제목 줄과 6px 띄운다 */
const CARD_BODY = 'mt-1.5'

/** 답변을 보낸 뒤: 도는 링 + 빛이 지나가는 문구. 문구는 2초마다 번갈아 바뀐다 (모션 줄이기면 링도 멈추고 첫 문구 고정) */
const WAITS = ['답변을 분석하고 있습니다.', '피드백을 작성하는 중입니다.']
function Thinking() {
  const reduce = useReducedMotion()
  const [step, setStep] = useState(0)
  useEffect(() => {
    if (reduce) return
    const t = window.setInterval(() => setStep((n) => (n + 1) % WAITS.length), 2000)
    return () => window.clearInterval(t)
  }, [reduce])
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2">
      <span aria-hidden className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-tint/15 border-t-toss motion-reduce:animate-none" />
      <motion.span key={step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.25 }} className="shimmer-text text-[14px] font-medium">
        {WAITS[reduce ? 0 : step]}
      </motion.span>
    </div>
  )
}

/**
 * 바닥 입력창: 흰 둥근 상자 안에 글자칸(내용에 맞춰 늘어남, 화면 40%까지) + 아래 줄에 글자 수 · 마이크 · 보내기.
 * Ctrl/⌘ + Enter로도 보낼 수 있다(안내 문구는 없음. 그냥 Enter는 줄바꿈: 면접 답변은 길어서).
 */
function ChatInput({ value, onChange, onSubmit, sending, first }: { value: string; onChange: (v: string) => void; onSubmit: (e?: FormEvent) => void; sending: boolean; first: boolean }) {
  const speech = useSpeechInput(onChange)
  const recording = speech.status !== 'idle'
  const textarea = useRef<HTMLTextAreaElement>(null)
  const speechLabel = speech.status === 'starting' ? '마이크 연결 중…' : speech.status === 'stopping' ? '입력 마무리 중…' : '듣고 있어요…'
  const canSend = Boolean(value.trim()) && !sending && !recording
  // 입력창 확대: 켜면 글자칸이 화면 65% 높이로 고정(위쪽으로만 늘어난다). 글자칸은 그대로 두고 높이만 바꾸며, 커서·스크롤은 전환 뒤 복원한다
  const [big, setBig] = useState(false)
  const reduce = useReducedMotion()
  const keep = useRef<{ start: number; end: number; top: number } | null>(null)
  const toggleBig = () => {
    const el = textarea.current
    if (el) {
      keep.current = { start: el.selectionStart, end: el.selectionEnd, top: el.scrollTop }
      if (!reduce) el.style.transition = 'height 200ms ease' // 전환은 토글할 때만 (글을 쓰는 중 늘어날 때는 바로)
    }
    setBig((v) => !v)
  }

  // 내용에 맞춰 높이를 늘리고(최대 화면 40%), 음성 입력 중에는 맨 아래를 보여 준다. 확대 중에는 65% 고정
  useLayoutEffect(() => {
    const el = textarea.current
    if (!el) return
    if (big) {
      el.style.height = '65svh'
    } else {
      // 높이를 'auto'로 잰 뒤 이전 값으로 돌려놓고 새 값으로 바꿔야 줄어드는 전환도 보인다
      const prev = el.style.height
      el.style.height = 'auto'
      const content = el.scrollHeight
      el.style.height = prev
      el.getBoundingClientRect()
      el.style.height = `${Math.min(content, window.innerHeight * 0.4)}px`
    }
    if (recording) el.scrollTop = el.scrollHeight
    const saved = keep.current
    if (saved) {
      keep.current = null
      el.focus({ preventScroll: true })
      el.setSelectionRange(saved.start, saved.end)
      el.scrollTop = saved.top
    }
  }, [value, recording, big])

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) onSubmit(event)
      }}
      className="relative rounded-3xl bg-card px-4 pt-3 pb-2.5 shadow-[0_0_0_1px_rgba(16,24,40,0.06),0_12px_32px_-12px_rgba(16,24,40,0.18)]"
    >
      {/* 확대 토글: 누를 때 글자칸이 포커스를 잃지 않게 mousedown을 막는다 */}
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleBig}
        aria-label={big ? '입력창 작게' : '입력창 크게'}
        aria-pressed={big}
        className="absolute top-1.5 right-2 grid h-8 w-8 place-items-center text-mute transition-colors outline-none hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={big ? 'M10 14l-6 6M4 15v5h5M14 10l6-6M15 4h5v5' : 'M14 10l6-6M15 4h5v5M10 14l-6 6M9 20H4v-5'} />
        </svg>
      </button>
      <textarea
        ref={textarea}
        autoFocus={first}
        rows={2}
        aria-label="답변"
        placeholder={first ? '생각나는 대로 적거나, 마이크를 눌러 말해 보세요.' : '더 나은 답변으로 다시 답해 보세요.'}
        value={value}
        readOnly={recording || sending}
        aria-describedby="speech-input-status"
        onChange={(e) => onChange(e.target.value)}
        onTransitionEnd={(e) => {
          if (e.propertyName === 'height') e.currentTarget.style.transition = ''
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSend) {
            e.preventDefault()
            onSubmit()
          }
        }}
        className="thin-scroll block [&::-webkit-scrollbar-track]:mt-9 w-full resize-none bg-transparent pr-7 text-[16px] leading-relaxed text-paper outline-none placeholder:text-dim sm:text-[15px]"
      />
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <span className="text-[12px] text-mute tabular-nums">
          {value.trim().length}자
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (recording ? speech.stop() : speech.start(value))}
            disabled={sending || speech.status === 'stopping'}
            aria-label={recording ? '음성 입력 중지' : '마이크로 답변 입력'}
            title={recording ? '음성 입력 중지' : '마이크로 답변 입력'}
            aria-pressed={recording}
            aria-describedby="speech-input-status"
            className={`grid h-9 w-9 place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${recording ? 'text-toss' : 'text-soft hover:text-paper'}`}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
            </svg>
          </button>
          <button
            type="submit"
            disabled={!canSend}
            aria-label="보내기"
            title="보내기"
            className="grid h-9 w-9 place-items-center rounded-full bg-toss text-white transition-colors hover:bg-toss-hover disabled:cursor-not-allowed disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
      <div id="speech-input-status" role="status" aria-live="polite" aria-atomic="true" className={speech.error ? 'mt-1 text-[12px] leading-relaxed text-mute' : 'sr-only'}>
        {speech.error || (recording ? speechLabel : '')}
      </div>
    </form>
  )
}
