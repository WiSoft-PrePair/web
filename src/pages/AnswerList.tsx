import { SidebarIcon } from '../components/SidebarIcon'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useMatch, useNavigate, useOutletContext } from 'react-router'
import { PeriIdle } from '../components/PeriIdle'
import { PeriLetter } from '../components/PeriLetter'
import { AppHeader, Panel, ThemeRoot } from '../components/AppShell'
import { tossButton } from '../components/auth'
import { BottomSheet } from '../components/BottomSheet'
import { CoachMark } from '../components/CoachMark'
import { FilterMenu } from '../components/ListFilters'
import { TAGS, type Tag } from '../data/questions'
import { ApiError } from '../lib/api'
import { assignQuestion, fetchQuestions, fetchQuota, fetchTagCounts, type QuestionDetail } from '../lib/questionApi'
import type { QuestionItem } from '../lib/questionMap'

/**
 * 텍스트 면접 (ChatGPT식): 왼쪽 사이드바에 받은 질문 목록, 오른쪽에 고른 질문(답변 화면, <Outlet />).
 * 질문을 눌러도 사이드바는 그대로 있고 오른쪽만 바뀐다. 주소는 /app/answer(아무것도 안 고름), /app/answer/:id.
 * 사이드바: 넓은 화면에서 본문 판과 같은 왼쪽 선(화면에서 12px)에서 시작하는 글로시한 판. 본문 판처럼 흰 테두리 8px + 둥근 모서리 32px, 하늘·연보라·살구빛 그라데이션.
 * 제목 + 접기 아이콘 → 검색(돋보기 + 밑줄) → 필터(전체 ⌄, 누르면 흰 카드) → 질문 줄(점수 링 | 질문 두 줄 / 아래 분류(왼쪽) · 날짜(오른쪽)) → 맨 아래 '새 질문 받기' 버튼.
 * 고른 줄은 흰 카드처럼 떠오른다(다른 줄로 미끄러지듯 옮겨 감). 커서를 올리면 글자만 진해진다.
 * 넓은 화면에서만 사이드바와 오른쪽을 나란히 둔다. 좁은 화면은 목록 화면 → 질문 화면으로 넘어간다.
 */
const PAGE_SIZE = 20 // 한 번에 받는 수 (서버 최대 20)
const EASE = [0.22, 1, 0.36, 1] as const
/** 받은 질문 창 안에서 아래에서 살짝 올라오며 나타나기 */
const COLLAPSED_KEY = 'prepair-answer-sidebar-collapsed'
const TOUR_KEY = 'prepair:tour:text:v1'
/** 체험 가이드 단계: 대상(data-tour)과 안내 문구 */
const TOUR = [
  { target: '[data-tour="new-question"]', title: '질문 받기', text: '먼저 질문을 하나 받아 볼까요?' },
  { target: '[data-tour="quota"]', title: '남은 횟수', text: '질문은 하루에 3개까지 받을 수 있어요.' },
  { target: '[data-tour="tag-menu"]', title: '분류 고르기', text: '연습하고 싶은 분류를 고르고 질문 받기를 눌러 보세요.' },
  // 받은 질문 창 전체를 비추고, 그 안의 '지금 답하기'를 누르게 한다
  { target: '[aria-modal="true"][aria-label="새 질문"]', anchor: '[data-tour="answer-now"]', title: '받은 질문', text: '질문이 도착했어요. 바로 답하거나, 목록에 두고 나중에 답할 수 있어요.' },
]
const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 질문 생성 메뉴의 분류 설명 */
const TAG_DESC: Record<Tag, string> = {
  '기술 이해': '아는 개념을 내 말로 쉽게 설명해 봐요.',
  '문제 해결': '주어진 상황을 어떻게 풀지 물어요.',
  협업: '팀에서 함께 일하며 겪은 경험을 물어요.',
  'AI 활용': 'AI를 활용하고 검증하는 방법을 물어요.',
}

/** 받은 질문 창의 글자들이 차례로 올라오는 모양 */
const RISE = { hidden: { opacity: 0, y: 8 }, shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } } }

/** 질문 생성 메뉴에서만 쓰는 분류 이름 (다른 화면은 TAGS 이름 그대로) */
const TAG_LABEL: Partial<Record<Tag, string>> = { 협업: '협업 경험' }

/** 오른쪽 화면(질문·빈 화면)이 사이드바에 부탁할 수 있는 일 */
export type AnswerOutlet = { refresh: () => void; collapsed: boolean }
export const useAnswerOutlet = () => useOutletContext<AnswerOutlet>()

export default function AnswerList() {
  const navigate = useNavigate()
  const activeId = useMatch('/app/answer/:id')?.params.id
  const [query, setQuery] = useState('')
  const [keyword, setKeyword] = useState('') // 서버로 보내는 검색어 (입력이 멈추고 0.3초 뒤)
  // 필터: 전체(null) · 분류
  const [tag, setTag] = useState<Tag | null>(null)

  // 사이드바 접기 (넓은 화면만, 이 브라우저에 기억)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const toggleCollapsed = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, v ? '0' : '1')
      } catch {
        /* 저장이 막힌 환경이면 이번 방문 동안만 */
      }
      return !v
    })

  // 새 질문 메뉴: 바깥을 누르거나 Esc를 누르면 닫는다
  const [creating, setCreating] = useState(false)
  const createRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!creating) return
    const onDown = (e: PointerEvent) => !createRef.current?.contains(e.target as Node) && setCreating(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCreating(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [creating])

  // 목록: 검색어·태그가 바뀌면 처음부터 다시 받는다
  const [list, setList] = useState<QuestionItem[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const serverTag = tag ?? undefined
  // 태그·검색을 바꿔 처음부터 다시 받는 중: 이전 목록을 흐리게 두었다가, 새 목록이 오면 살짝 떠오르며 바뀐다
  const [refreshing, setRefreshing] = useState(false)
  const [version, setVersion] = useState(0)
  const lastReq = useRef(0)
  const load = (from: string | null) => {
    const req = ++lastReq.current
    setLoading(true)
    setRefreshing(from === null)
    setError(null)
    return fetchQuestions({ cursor: from, size: PAGE_SIZE, tag: serverTag, keyword: keyword || undefined })
      .then((r) => {
        if (req !== lastReq.current) return
        setList((prev) => (from ? [...prev, ...r.items] : r.items))
        if (!from) setVersion((v) => v + 1)
        setCursor(r.nextCursor)
        setHasNext(r.hasNext)
      })
      .catch((e) => {
        if (req !== lastReq.current) return
        setError(e instanceof ApiError ? e.message : '목록을 불러오지 못했어요.')
      })
      .finally(() => {
        if (req !== lastReq.current) return
        setLoading(false)
        setRefreshing(false)
      })
  }
  useEffect(() => {
    void load(null)
  }, [serverTag, keyword])
  // 무한 스크롤: 목록 맨 끝이 보이면 다음 페이지. 받기가 끝날 때마다 다시 판정해 화면이 안 찼으면 이어서 받는다
  const scrollRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = scrollRef.current
    const end = endRef.current
    if (!root || !end || loading || !hasNext || error) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && void load(cursor), { root, rootMargin: '0px 0px 120px 0px' })
    io.observe(end)
    return () => io.disconnect()
  }, [loading, hasNext, cursor, error])
  // 회색 줄(불러오는 중)은 0.3초가 지나도 목록이 없을 때만 보인다. 빠르면 번쩍였다 사라져 오히려 어색하다
  const [slow, setSlow] = useState(false)
  const waiting = loading && list.length === 0
  useEffect(() => {
    if (!waiting) return setSlow(false)
    const t = window.setTimeout(() => setSlow(true), 300)
    return () => window.clearTimeout(t)
  }, [waiting])
  useEffect(() => {
    const t = window.setTimeout(() => setKeyword(query.trim().slice(0, 50)), 300)
    return () => window.clearTimeout(t)
  }, [query])

  // 필터 옆 개수 · 오늘 남은 횟수
  const [counts, setCounts] = useState<{ total: number; counts: Record<Tag, number> } | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const [limit, setLimit] = useState<number | null>(null)
  const loadMeta = () => {
    fetchTagCounts().then(setCounts, () => {})
    fetchQuota().then((q) => {
      setLeft(q.remaining)
      setLimit(q.limit)
    }, () => {})
  }
  useEffect(loadMeta, [])

  // 질문 받기: 받은 질문을 창으로 먼저 보여 준다 (바로 이동하면 무엇을 받았는지 볼 틈이 없다)
  const [assigning, setAssigning] = useState(false)
  // 메뉴에서 고른 분류 (열 때마다 첫 분류). '질문 받기'를 눌러야 받는다
  const [picked, setPicked] = useState<Tag>(TAGS[0])
  const [received, setReceived] = useState<QuestionDetail | null>(null)
  const reduceMotion = useReducedMotion()
  // 알림은 메뉴 안에 끼우지 않고 화면 아래 가운데에 잠깐 띄운다 (메뉴 크기가 바뀌지 않게)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>(undefined)
  const notify = (text: string) => {
    setToast(text)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2000)
  }
  const assign = (t: Tag) => {
    if (assigning) return
    // 오늘 다 받았으면 서버에 보내지 않는다 (메뉴 머리말에도 이미 적혀 있다)
    if (left === 0) {
      notify('오늘 받을 수 있는 질문을 모두 받았어요. 내일 다시 받아 보세요.')
      return
    }
    setAssigning(true)
    assignQuestion(t)
      .then((q) => {
        setCreating(false)
        setReceived(q)
        // '나중에'를 눌러도 목록·개수·남은 횟수에 바로 보이게 다시 받는다
        void load(null)
        loadMeta()
      })
      .catch((e) => {
        endTour()
        notify(e instanceof ApiError ? e.message : '질문을 받지 못했어요.')
        fetchQuota().then((q) => setLeft(q.remaining), () => {})
      })
      .finally(() => setAssigning(false))
  }

  // 첫 방문 체험 가이드: 새 질문 받기 → 분류 고르기 → 지금 답하기 → 입력창 (0 = 꺼짐, 1~4). 레이아웃이라 질문 화면으로 옮겨 가도 이어진다
  const [tourStep, setTourStep] = useState(0)
  const tourInit = useRef(false)
  const endTour = () => {
    try {
      localStorage.setItem(TOUR_KEY, '1')
    } catch {
      /* 저장이 막힌 환경이면 이번 방문 동안만 */
    }
    setTourStep(0)
  }
  // 시작: 넓은 화면에서 처음 온 사람에게 한 번 (?tour=1 이면 저장값과 무관하게 시험용으로). 남은 횟수를 안 뒤에 정한다
  useEffect(() => {
    if (tourInit.current || left === null) return
    tourInit.current = true
    if (!window.matchMedia('(min-width: 1024px)').matches) return
    let seen = false
    try {
      seen = localStorage.getItem(TOUR_KEY) !== null
    } catch {
      /* 읽을 수 없으면 처음으로 본다 */
    }
    if (seen && new URLSearchParams(location.search).get('tour') !== '1') return
    // 오늘 다 받았으면 체험할 수 없으니 보여 주지 않고 끝낸다
    if (left === 0) return endTour()
    setTourStep(1)
  }, [left])
  // 단계 넘기기: 사용자가 실제로 한 일(메뉴 열기·질문 받기·창 닫기)을 보고 다음으로
  useEffect(() => {
    if (tourStep === 1 && creating) setTourStep(2)
    else if (tourStep === 2 || tourStep === 3) {
      // 2단계(남은 횟수)는 '다음' 버튼으로 넘어간다. 3단계에서 질문을 받으면 다음으로
      if (tourStep === 3 && received) setTourStep(4)
      else if (!creating && !assigning && !received) setTourStep(1) // 고르지 않고 메뉴를 닫았으면 다시 1단계
    } else if (tourStep === 4 && !received) endTour() // 마지막: 질문 창을 닫으면(지금 답하기 · 나중에 · 닫기) 끝
  }, [tourStep, creating, received, assigning])

  const items = list
  const tabs = [null, ...TAGS].map((t) => ({
    key: t ?? '전체',
    label: t ?? '전체',
    count: t === null ? (counts?.total ?? 0) : (counts?.counts[t] ?? 0),
  }))

  // 오른쪽 화면에서 답변을 저장한 뒤 목록과 점수를 갱신한다.
  const outlet: AnswerOutlet = {
    refresh: () => {
      void load(null)
      loadMeta()
    },
    collapsed,
  }

  return (
    // 넓은 화면은 사이드바를 화면 왼쪽 끝에 붙이려고 AppShell의 가운데 정렬 본문 대신 틀을 직접 짠다
    <ThemeRoot className="min-h-svh text-soft [--side:var(--gutter)] lg:[--side:clamp(40px,6.25vw,120px)]">
      <AppHeader layout="inset" />
      <Panel>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          title={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          aria-expanded={!collapsed}
          aria-controls="answer-sidebar"
          className={`fixed top-[76px] left-14 z-[6] hidden h-8 w-8 place-items-center rounded-lg text-mute transition-[translate,color] duration-300 hover:text-paper focus-visible:outline-2 focus-visible:outline-toss motion-reduce:transition-none lg:grid ${collapsed ? '' : 'translate-x-[196px]'}`}
        >
          <SidebarIcon />
        </button>
        {/* ───── 사이드바: 넓은 화면은 헤더 아래 왼쪽 끝에 고정, 접으면 왼쪽으로 밀려 들어간다. 좁은 화면은 질문을 고르기 전에만 본문처럼 보인다 ───── */}
        <aside
          id="answer-sidebar"
          aria-label="받은 질문"
          className={`mx-[var(--gutter)] mt-24 flex-col in-data-[theme=light]:mt-10 lg:fixed lg:top-[52px] lg:bottom-3 lg:left-3 lg:z-[5] lg:m-0 lg:flex lg:w-[288px] lg:rounded-[32px] lg:border-8 lg:border-r-0 lg:border-white lg:[background:radial-gradient(420px_360px_at_0%_0%,#eaf3ff,transparent_75%)_padding-box,radial-gradient(420px_420px_at_100%_45%,#f3efff,transparent_75%)_padding-box,radial-gradient(380px_360px_at_20%_100%,#fdf4f1,transparent_75%)_padding-box,#f8faff_padding-box] lg:px-3 lg:pt-4 lg:shadow-[0_10px_40px_-16px_rgba(79,76,254,0.18)] lg:transition-transform lg:duration-300 motion-reduce:transition-none ${activeId ? 'hidden' : 'flex'} ${collapsed ? 'lg:-translate-x-[calc(100%+12px)]' : ''}`}
        >
          <div className="px-2 pb-1">
            <h1 className="flex items-center text-[17px] font-semibold tracking-tight text-paper lg:min-h-8">텍스트 면접</h1>
          </div>

          {/* 검색: 돋보기 + 글자칸만, 아래 얇은 선 하나 (상자·바탕 없이) */}
          <label className="mx-2 mt-2 flex items-center gap-1.5 border-b border-tint/10 pb-1.5 text-mute transition-colors focus-within:border-tint/25 focus-within:text-paper">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              aria-label="질문 검색"
              placeholder="질문 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              className="w-full bg-transparent text-[16px] leading-5 text-paper outline-none placeholder:text-dim sm:text-[13px] [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="검색어 지우기" onClick={() => setQuery('')} className="shrink-0 text-mute transition-colors hover:text-paper">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </label>

          {/* 필터: '전체 3 ⌄' 작은 회색 버튼을 오른쪽에 (왼쪽이면 목록 첫 줄처럼 읽힌다). 누르면 흰 카드가 오른쪽 끝에 맞춰 뜬다 */}
          <div className="mt-1.5 flex justify-end px-1">
            <FilterMenu tabs={tabs} active={tag ?? '전체'} onTab={(k) => setTag(k === '전체' ? null : (k as Tag))} alignEnd triggerClassName="px-2 py-1 text-[12px] text-mute hover:text-soft" />
          </div>

          {/* 목록: 줄은 분류 · 날짜 / 질문 두 줄. 넓은 화면은 사이드바 안에서만 스크롤. '전체' 줄 위(밑줄)·아래(선택 카드 윗변) 간격을 10px로 같게 */}
          <div ref={scrollRef} className="thin-scroll mt-1.5 -mr-2 min-h-0 flex-1 overflow-y-auto pr-2 pb-2">
            <motion.ul key={version} initial={{ opacity: 0 }} animate={{ opacity: refreshing ? 0.4 : 1 }} transition={{ duration: 0.2 }}>
              {items.map((r) => {
                const on = r.id === activeId
                const today = r.assignedDate === todayIso()
                return (
                  <li key={r.id} className="group relative">
                    {/* 고른 줄: 반투명 흰 바탕(그림자 없이)이 미끄러지듯 옮겨 간다 */}
                    {on && <motion.span layoutId="answer-active-row" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="absolute inset-0 rounded-xl bg-white/55 ring-1 ring-white/80" />}
                    {/* 줄: 위에 분류(왼쪽, 11.5px) · 날짜(오른쪽, 10.5px) / 아래 질문 두 줄 12px (분류는 중간 굵기로 한 단계 물러나게) */}
                    <Link to={`/app/answer/${r.id}`} aria-current={on ? 'page' : undefined} title={r.question} className="relative flex items-start px-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[11.5px] text-mute tabular-nums transition-colors group-hover:text-soft">
                          {/* 분류 앞 작은 원: 답한 질문 = 회색 원 속 체크, 안 한 질문 = 빈 점선 원 (체크박스처럼). status가 ANSWERED면 답변 완료 */}
                          <span className={`grid size-3.5 shrink-0 place-items-center rounded-full ${r.answered ? 'bg-tint/10 text-sub' : 'border border-dashed border-dim'}`}>
                            {r.answered && (
                              <>
                                <svg viewBox="0 0 24 24" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                                </svg>
                                <span className="sr-only">답변 완료,</span>
                              </>
                            )}
                            {!r.answered && <span className="sr-only">아직 답하지 않음,</span>}
                          </span>
                          <span className="font-medium text-toss">{r.tag}</span>
                          <span className="ml-auto text-[10.5px]">{today ? '오늘' : r.date}</span>
                        </span>
                        <span className={`mt-1.5 line-clamp-2 break-all text-[12px] leading-[18px] transition-colors ${on ? 'font-semibold text-paper' : 'text-sub group-hover:text-paper'}`}>{r.question}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </motion.ul>

            {error && (
              <p className="px-3 pt-8 text-[13px] text-mute">
                {error}{' '}
                <button type="button" onClick={() => void load(list.length === 0 ? null : cursor)} className="font-medium text-paper underline underline-offset-4">
                  다시 시도
                </button>
              </p>
            )}

            {!error && !loading && items.length === 0 && (
              <p className="px-3 pt-4 text-[13px] leading-relaxed text-mute">
                {keyword ? `‘${keyword}’에 맞는 질문이 없어요.` : tag ? '이 분류의 질문이 아직 없어요.' : '아직 받은 질문이 없어요.'}
              </p>
            )}

            {/* 처음 불러오는 동안: 제목 줄 모양의 회색 막대 */}
            {slow && waiting && !error && (
              <ul aria-label="불러오는 중" className="motion-safe:animate-pulse">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <span className="h-7 w-7 shrink-0 rounded-full bg-tint/[0.06]" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-3.5 rounded-md bg-tint/[0.06]" style={{ width: `${88 - (i % 4) * 12}%` }} />
                      <span className="block h-3.5 w-14 rounded-full bg-tint/[0.06]" />
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {loading && list.length > 0 && !refreshing && <p className="px-3 py-2 text-[13px] text-mute">불러오는 중…</p>}
            <div ref={endRef} />
          </div>
          {/* 새 질문: 사이드바 맨 아래 파란 버튼. 누르면 위로 분류 메뉴가 펼쳐진다 */}
          <div ref={createRef} className="relative mt-2 shrink-0 pb-1">
            <button
              type="button"
              data-tour="new-question"
              aria-expanded={creating}
              // 메뉴가 열려 있으면 고른 분류로 질문을 받는다
              onClick={() => {
                if (!creating) {
                  setPicked(TAGS[0])
                  setCreating(true)
                } else assign(picked)
              }}
              disabled={creating && (left === 0 || assigning)}
              className="h-11 w-full rounded-xl bg-toss text-[14px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(49,130,246,0.6)] transition-[background-color,transform] hover:bg-toss-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-toss disabled:active:scale-100"
            >
              {!creating ? '새 질문 받기' : left === 0 ? '내일 다시 받을 수 있어요' : '질문 받기'}
            </button>
            <AnimatePresence>
              {creating && (
                <motion.section
                  data-tour="tag-menu"
                  data-theme="light"
                  aria-label="질문 분류"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 32 } }}
                  exit={{ opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.14, ease: 'easeIn' } }}
                  className="absolute right-0 bottom-full left-0 z-20 mb-2 origin-bottom rounded-2xl bg-white px-4 pt-3 pb-4 shadow-[0_16px_40px_-12px_rgba(16,24,40,0.35)]"
                >
                  <div className="mx-1 flex items-center justify-between pt-2.5">
                    <p className="text-[15px] leading-none font-semibold text-paper">{left === 0 ? '오늘 질문을 모두 받았어요' : '어떤 질문을 받을까요?'}</p>
                    <span
                      data-tour="quota"
                      aria-label={left === null || limit === null ? undefined : `오늘 ${limit}회 중 ${left}회 남음`}
                      className="shrink-0 -translate-y-px text-[12px] leading-none text-mute tabular-nums"
                    >
                      ({left ?? '–'}/{limit ?? '–'})
                    </span>
                  </div>
                  <p className="mx-1 mt-2 text-[11.5px] leading-4 text-mute">{left === 0 ? '내일 다시 질문을 받을 수 있어요.' : '내 직무에 맞춘 질문 1개를 받아요.'}</p>
                  <div
                    role="radiogroup"
                    aria-label="질문 분류"
                    className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-toss/[0.06] p-1"
                    onKeyDown={(e) => {
                      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
                      if (!step || left === 0) return
                      e.preventDefault()
                      const next = TAGS[(TAGS.indexOf(picked) + step + TAGS.length) % TAGS.length]
                      setPicked(next)
                      e.currentTarget.querySelector<HTMLButtonElement>(`[data-tag="${next}"]`)?.focus()
                    }}
                  >
                    {TAGS.map((t) => {
                      // 오늘 다 받았으면(0회) 분류를 고를 수 없다
                      const off = left === 0
                      const on = !off && t === picked
                      return (
                        <button
                          key={t}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          tabIndex={on ? 0 : -1}
                          disabled={off}
                          data-tag={t}
                          onClick={() => setPicked(t)}
                          className={`h-9 min-w-0 truncate rounded-lg px-1 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-toss/40 ${on ? 'bg-white font-semibold text-toss shadow-[0_1px_3px_rgba(16,24,40,0.12)]' : off ? 'cursor-not-allowed font-medium text-mute' : 'font-medium text-mute hover:text-sub'}`}
                        >
                          {TAG_LABEL[t] ?? t}
                        </button>
                      )
                    })}
                  </div>
                  {/* 고른 분류의 설명만 아래 한 줄로 (분류를 바꾸면 함께 바뀐다) */}
                  {left !== 0 && (
                    <p aria-live="polite" className="mx-1 mt-3.5 text-[11.5px] leading-4 text-mute">
                      {TAG_DESC[picked]}
                    </p>
                  )}
                </motion.section>
              )}
            </AnimatePresence>
          </div>

        </aside>

        {/* ───── 오른쪽: 고른 질문 (좁은 화면은 질문을 골랐을 때만). 넓은 화면은 사이드바 폭만큼 왼쪽을 비운다 ───── */}
        <main
          className={`min-w-0 px-[var(--gutter)] pt-24 pb-4 in-data-[theme=light]:pt-10 lg:pr-10 lg:transition-[padding] lg:duration-300 motion-reduce:transition-none ${activeId ? '' : 'hidden lg:block'} ${collapsed ? 'lg:pl-10' : 'lg:pl-[328px]'}`}
        >
          <Outlet context={outlet} />
        </main>
      </Panel>

      {/* 받은 질문 공개: 페리가 편지 봉투에서 질문지를 꺼내 보여 준다 (perry-question-letter-final.html) */}
      <BottomSheet open={received !== null} title="새 질문" hideTitle onClose={() => setReceived(null)}>
        {received && (
          <>
            {/* 편지 장면(약 1초) → 0.5초부터 한마디 · 분류 칩 · 질문 · 안내 · 버튼 · 남은 횟수가 위에서부터 0.06초 간격으로 올라온다 */}
            <div className="flex flex-col items-center text-center">
              <PeriLetter />
              <motion.div
                className="w-full"
                initial={reduceMotion ? false : 'hidden'}
                animate="shown"
                variants={{ hidden: {}, shown: { transition: { delayChildren: 0.5, staggerChildren: 0.06 } } }}
              >
                <motion.p variants={RISE} aria-hidden className="mb-4 text-[13px] text-mute">페리가 질문을 골라 왔어요.</motion.p>
                <motion.span variants={RISE} className="inline-block rounded-full bg-[#edf4ff] px-3 py-1 text-[12px] font-semibold text-[#367de5]">{received.tag}</motion.span>
                <motion.p variants={RISE} className="mt-3 mb-2 text-[17px] leading-[1.6] font-bold tracking-[-0.03em] text-balance text-paper">{received.question}</motion.p>
                <motion.p variants={RISE} className="text-[13px] text-mute">떠오르는 경험부터 편하게 적어 보세요.</motion.p>
                <motion.button
                  variants={RISE}
                  type="button"
                  data-tour="answer-now"
                  onClick={() => {
                    setReceived(null)
                    navigate(`/app/answer/${received.id}`)
                  }}
                  className={`mt-5 w-full ${tossButton}`}
                >
                  답변하러 가기
                </motion.button>
                {/* 보조 정보: 오늘 남은 횟수 (받은 뒤 다시 불러온 값). 나중에 답하려면 창 바깥이나 닫기로 */}
                {left !== null && <motion.p variants={RISE} className="mt-3 text-[12px] text-mute">{left === 0 ? '오늘 받을 수 있는 질문을 모두 받았어요.' : `오늘 ${left}번 더 받을 수 있어요.`}</motion.p>}
              </motion.div>
            </div>
          </>
        )}
      </BottomSheet>

      {tourStep > 0 && (
        <CoachMark
          target={TOUR[tourStep - 1].target}
          anchor={TOUR[tourStep - 1].anchor}
          title={TOUR[tourStep - 1].title}
          text={TOUR[tourStep - 1].text}
          step={tourStep}
          total={TOUR.length}
          onSkip={endTour}
          pad={tourStep === 3 || tourStep === 4 ? 0 : undefined}
          action={tourStep === 2 ? { label: '다음', onClick: () => setTourStep(3) } : undefined}
        />
      )}

      {/* 알림 (마이페이지 저장 알림과 같은 모양) */}
      <AnimatePresence>
        {toast && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-full border border-line bg-card px-4 py-2 text-[13px] whitespace-nowrap text-paper shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35)]"
          >
            {toast}
          </motion.p>
        )}
      </AnimatePresence>
    </ThemeRoot>
  )
}

/** 질문을 아직 안 고른 오른쪽 화면 (넓은 화면만 보인다) */
export function AnswerHome() {
  // 페리 → 제목 → 설명이 차례로 올라온다 (화상 면접 빈 화면과 같은 값. 동작 줄이기면 바로 보임)
  const reduce = useReducedMotion()
  const rise = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: 0.1 + i * 0.12, ease: [0.22, 1, 0.36, 1] as const },
  })
  return (
    <div className="mt-[30px] flex min-h-[60svh] flex-col items-center justify-center text-center">
      <motion.div {...rise(0)}>
        <PeriIdle />
      </motion.div>
      <motion.p {...rise(1)} className="mt-4 text-[18px] font-semibold tracking-tight text-paper">어떤 질문으로 연습해 볼까요?</motion.p>
      <motion.p {...rise(2)} className="mt-1 text-[14px] text-mute">왼쪽에서 질문을 고르거나, 왼쪽 아래 새 질문 받기를 눌러 보세요.</motion.p>
    </div>
  )
}
