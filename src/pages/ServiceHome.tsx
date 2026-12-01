import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import jobs from '../assets/icons/jobs.webp'
import reward from '../assets/icons/reward.webp'
import text from '../assets/icons/text.webp'
import video from '../assets/icons/video.webp'
import { AppHeader, Panel, ThemeRoot, useSoon } from '../components/AppShell'
import { HeroMemo } from '../components/HeroMemo'
import { daysLeft, type JobPost, openPosts } from '../data/jobs'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * 서비스 홈 (화면만, API 연동은 아직): 히어로(3D 말풍선 애니메이션 + 큰 글씨) → 면접 바로가기 아이콘 줄.
 */
export default function ServiceHome() {
  const { soon, toast } = useSoon()
  // 메인은 스크롤 위치를 기억하지 않는다: 새로고침·뒤로 가기·다른 화면에서 들어와도 늘 맨 위에서 시작
  useEffect(() => {
    const prev = history.scrollRestoration
    history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    return () => {
      history.scrollRestoration = prev
    }
  }, [])
  const posts = openPosts()
  const row = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion() // 동작 줄이기면 공고 넘김도 바로 이동
  const count = posts.length
  // 한 쪽 = 한 화면에 보이는 카드 수. move = 한 쪽만큼 넘기는 거리(카드 단위라 snap과 어긋나지 않는다)
  const [pg, setPg] = useState({ page: 0, pages: 1, move: 0, start: true, end: false })
  const measure = useCallback(() => {
    const el = row.current
    const card = el?.firstElementChild as HTMLElement | null
    if (!el || !card) return
    const step = card.offsetWidth + 12 // 카드 폭 + 간격(gap-3)
    const per = Math.max(1, Math.floor((el.clientWidth - 24 + 12 + 1) / step)) // 안쪽 여백(px-3 x2)을 뺀 폭에 들어가는 카드 수
    const pages = Math.ceil(count / per)
    const start = el.scrollLeft <= 1
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    const page = end ? pages - 1 : Math.min(pages - 1, Math.floor(Math.round(el.scrollLeft / step) / per))
    setPg((p) => (p.page === page && p.pages === pages && p.move === per * step && p.start === start && p.end === end ? p : { page, pages, move: per * step, start, end }))
  }, [count])
  useEffect(() => {
    const el = row.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])
  return (
    <ThemeRoot className="min-h-svh text-soft [--side:var(--gutter)] lg:[--side:clamp(40px,6.25vw,120px)]">
      <AppHeader layout="inset" />
      <Panel className="app-panel-main">
      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
        className="mx-auto max-w-[calc(960px+2*var(--side))] px-[var(--side)] pt-24 pb-16 xl:pt-28 in-data-[theme=light]:pt-14 xl:in-data-[theme=light]:pt-6"
      >
        {/* 보이는 화면이 낮으면(크롬 탭·북마크 줄, 노트북 등) 히어로를 위로 당겨 공고 카드까지 한눈에. 캐릭터 칸 위쪽은 투명한 빈 공간이라 당겨도 헤더에 붙지 않는다 */}
        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-2 md:gap-12 md:[@media(max-height:860px)]:-mt-5">
          {/* 캐릭터 칸 뒤에만 옅은 하늘색 빛 (캐릭터보다 조금 크게, 글자·아래쪽은 흰색에 가깝게).
              넓은 화면은 칸째 오른쪽으로 옮겨, 질문지를 내미는 방향이 헤드라인으로 이어지게 */}
          <div className="relative md:translate-x-12">
            <div aria-hidden className="pointer-events-none absolute -inset-[10%] [background:radial-gradient(closest-side,#e9f2ff,rgba(233,242,255,0.55)_55%,transparent)]" />
            <HeroMemo />
          </div>
          <div>
            {/* 제목 두 줄 → 설명 순서로 0.12초씩 아래에서 올라오며 나타난다 (동작 줄이기면 바로) */}
            <h1 className="text-[32px] leading-[1.25] font-extrabold tracking-[-0.05em] text-paper sm:text-[40px] lg:text-[44px]">
              <Line i={0}>혼자 하던 면접 준비,</Line>
              <Line i={1}>
                이제 <span className="text-toss">PrePair</span>와 함께
              </Line>
            </h1>
            <Line i={2} as="p" className="mt-4 text-[16px] leading-[1.6] break-keep text-mute">
              내 직무에 맞춘 질문으로, 나만의 AI 면접 파트너와 연습해요.
            </Line>
          </div>
        </section>

        <nav aria-label="면접 바로가기" className="mt-2 flex justify-center gap-6 sm:gap-12">
          {[
            { to: '/app/answer', label: '텍스트 면접', icon: text },
            { to: '/app/interview/new', label: '화상 면접', icon: video },
          ].map((m) => (
            <Link key={m.to} to={m.to} className="group flex w-20 flex-col items-center gap-2 outline-none">
              <img
                src={m.icon}
                alt=""
                width={56}
                height={56}
                className="block h-14 w-14 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:-translate-y-1 group-focus-visible:scale-105 group-active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
                draggable={false}
              />
              <span className="text-[13px] leading-none whitespace-nowrap text-[#4e5968] transition-colors group-hover:text-paper group-focus-visible:text-paper">{m.label}</span>
            </Link>
          ))}
          {/* 페이지가 생기면 위 목록으로 옮긴다 */}
          {[
            { label: '공고 관리', icon: jobs },
            { label: '리워드 샵', icon: reward },
          ].map(({ label, icon }) => (
            <button key={label} type="button" onClick={() => soon(label)} className="group flex w-20 flex-col items-center gap-2 outline-none">
              <img
                src={icon}
                alt=""
                width={56}
                height={56}
                className="block h-14 w-14 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:-translate-y-1 group-focus-visible:scale-105 group-active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
                draggable={false}
              />
              <span className="text-[13px] leading-none whitespace-nowrap text-[#4e5968] transition-colors group-hover:text-paper group-focus-visible:text-paper">{label}</span>
            </button>
          ))}
        </nav>

        {posts.length > 0 && (
          <section aria-label="개발자 공고" className="mt-14 md:[@media(max-height:860px)]:mt-10">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-['Fredoka'] text-[13px] font-semibold tracking-[0.02em] text-toss">JOBS</p>
                <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-paper">지금 볼 만한 개발자 공고</h2>
              </div>
              {pg.pages > 1 && (
                <div className="flex items-center gap-1">
                  <p aria-live="polite" className="mr-1 text-[13px] text-mute tabular-nums">
                    <span className="font-medium text-paper">{pg.page + 1}</span> / {pg.pages}
                  </p>
                  {([-1, 1] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      aria-label={dir < 0 ? '이전 공고' : '다음 공고'}
                      disabled={dir < 0 ? pg.page === 0 : pg.page === pg.pages - 1}
                      onClick={() => row.current?.scrollBy({ left: dir * pg.move, behavior: reduce ? 'auto' : 'smooth' })}
                      className="grid h-7 w-7 place-items-center text-mute transition-[color,transform] outline-none hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40 active:scale-90 disabled:opacity-30 disabled:hover:text-mute"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d={dir < 0 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
                      </svg>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* 줄은 사방으로 12~16px 넓혀 그림자·떠오른 카드가 잘리지 않게 하고(카드 위치는 그대로), flow-root로 위아래 여백이 겹쳐 사라지지 않게 한다 */}
            <div className="mt-6 mb-2 flow-root">
              <div
                ref={row}
                onScroll={measure}
                // 그림자 여백(좌우 12px)으로 옆 카드가 비쳐 보이지 않게: 넘길 카드가 남은 쪽만 자른다.
                // 카드 윤곽선은 카드 바깥 1px 그림자라, 경계(12px)보다 2px 바깥(10px)에서 잘라야 선이 살고 옆 카드는 가려진다
                style={{ clipPath: `inset(-16px ${pg.end ? 0 : '10px'} -16px ${pg.start ? 0 : '10px'})` }}
                className="-mx-3 -my-4 flex scroll-px-3 snap-x snap-mandatory gap-3 overflow-x-auto px-3 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {posts.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            </div>
          </section>
        )}
      </motion.main>
      </Panel>
      {toast}
    </ThemeRoot>
  )
}

/** 공고 카드: 누르면 공식 채용 페이지가 새 탭으로 열린다 */
function PostCard({ post }: { post: JobPost }) {
  const left = daysLeft(post.deadline)
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noopener"
      className="block w-[calc((100%-24px)/2.2)] shrink-0 snap-start md:w-[calc((100%-24px)/3)] lg:w-[calc((100%-48px)/5)] rounded-2xl border border-[#e3e9f2] bg-white p-4 transition-colors duration-200 outline-none hover:border-[#c6d5ee] hover:bg-[#f8fbff] focus-visible:border-[#c6d5ee] focus-visible:bg-[#f8fbff] focus-visible:ring-2 focus-visible:ring-toss/40"
    >
      {/* 모든 로고를 같은 둥근 네모 틀에: 색 바탕이 꽉 찬 로고는 채우고, 투명 로고는 여백을 둔다 */}
      <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-line bg-white">
        <img src={post.logo} alt={`${post.company} 로고`} width={40} height={40} className={`h-full w-full ${post.logoFill ? 'object-cover' : 'object-contain p-1.5'}`} draggable={false} />
      </span>
      <p className="mt-3 text-[12px] text-mute">{post.company}</p>
      <p className="line-clamp-2 text-[15px] font-semibold text-paper">{post.title}</p>
      <div className="mt-3 flex flex-wrap gap-1">
        {post.stack.map((t) => (
          <span key={t} className="rounded-full bg-tint/[0.05] px-2 py-0.5 text-[12px] text-soft">
            {t}
          </span>
        ))}
      </div>
      <p className={`mt-3 text-[12px] ${left !== null && left <= 7 ? 'text-toss' : 'text-mute'}`}>{left === null ? '상시' : `D-${left}`}</p>
    </a>
  )
}

/** 히어로 글자 한 줄: i번째 순서로 살짝 늦게 나타난다 */
function Line({ i, as = 'span', className = 'block', children }: { i: number; as?: 'span' | 'p'; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const Tag = as === 'p' ? motion.p : motion.span
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 + i * 0.12, ease: EASE }}
    >
      {children}
    </Tag>
  )
}
