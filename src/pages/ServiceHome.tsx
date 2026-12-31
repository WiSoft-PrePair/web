import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useEffect } from 'react'
import { AppHeader, Panel, ThemeRoot, useSoon } from '../components/AppShell'
import { InterviewBar } from '../components/InterviewBar'
import { ServiceHero } from '../components/ServiceHero'
import { daysLeft, type JobPost, openPosts } from '../data/jobs'

const EASE = [0.22, 1, 0.36, 1] as const
// 채용 공고 섹션은 재개할 때까지 메인에서 숨긴다.
const SHOW_JOB_POSTS = false

/**
 * 서비스 홈: 소개 문구 → 개발자 공고.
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
  const reduce = useReducedMotion() // 동작 줄이기면 공고 벨트를 멈추고 손으로 넘기게
  return (
    <ThemeRoot className="min-h-svh text-soft [--side:var(--gutter)] lg:[--side:clamp(40px,6.25vw,120px)]">
      <AppHeader layout="inset" />
      <Panel className="app-panel-main">
      <main>
        <ServiceHero />
        <div className="mx-auto max-w-[1120px] px-5 sm:px-8 lg:px-12">
        {SHOW_JOB_POSTS && posts.length > 0 && (
          <section aria-label="개발자 공고" className="mt-10 md:mt-12">
            {/* 가운데 큰 제목: 작은 윗줄(파랑, 굵게) + 두 줄 크고 굵은 제목. 윗줄 ↔ 제목 간격을 제목 두 줄 사이 간격과 눈으로 같게 */}
            <div className="text-center">
              {/* 히어로 제목처럼 윗줄 → 제목 1줄 → 2줄이 차례로 올라온다. 이 구역은 스크롤해 보일 때 시작 */}
              <Line i={0} view as="p" className="text-[12px] font-extrabold tracking-[-0.01em] text-[#3182F6] lg:text-[14px]">
                목표 기업이 정해졌다면
              </Line>
              <h2 className="text-[22px] leading-[1.35] font-extrabold tracking-[-0.03em] text-[#191F28] sm:text-[clamp(22px,2.1vw,30px)]">
                <Line i={1} view>
                  실제 공고를 보며
                </Line>
                <Line i={2} view>
                  면접 준비를 시작해 보세요
                </Line>
              </h2>
            </div>
            {/* 공고 벨트: 카드가 왼쪽으로 천천히 흐르며 끝없이 이어진다(목록을 두 번 이어 붙여 반 바퀴마다 제자리).
                마우스를 올리거나 키보드로 카드를 고르면 멈춘다. 양 끝은 흐리게 사라진다.
                (index.css의 .animate-marquee는 레이어 밖 규칙이라 hover 멈춤을 덮어써서, 같은 keyframes를 Tailwind 임의 값으로 건다)
                위아래 16px 여백은 떠오른 카드·그림자가 잘리지 않게. 동작 줄이기면 멈춘 채 손으로 가로 스크롤 */}
            <div
              className={`-mx-3 mt-6 -mb-4 px-3 py-4 [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)] ${reduce ? 'overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : 'overflow-hidden'}`}
            >
              <div
                className={`flex w-max ${reduce ? 'gap-4' : 'animate-[marquee_40s_linear_infinite] hover:[animation-play-state:paused] has-[:focus-visible]:[animation-play-state:paused]'}`}
                style={reduce ? undefined : { animationDuration: `${posts.length * 5}s` }}
              >
                {(reduce ? posts : [...posts, ...posts]).map((p, i) => (
                  // 반복 재생: 카드마다 오른쪽 16px(간격)를 붙여야 목록 두 벌의 길이가 정확히 같아져 이음매가 튀지 않는다
                  <div key={`${p.id}-${i}`} className={reduce ? undefined : 'pr-4'}>
                    <PostCard post={p} copy={i >= posts.length} />
                  </div>
                ))}
              </div>
            </div>
            {/* 전체보기: 벨트 아래 가운데의 작은 알약 버튼(옅은 테두리 + 회색 글자). 공고 목록 화면이 생기기 전까지는 준비 중 안내 */}
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => soon('전체 공고')}
                className="inline-flex h-9 items-center rounded-full border border-[#e3e7ec] bg-white px-4 text-[12px] font-medium text-[#4e5968] transition-colors outline-none hover:border-[#cfd5dd] hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40"
              >
                전체 공고 보기
              </button>
            </div>
          </section>
        )}
        </div>
      </main>
      </Panel>
      <InterviewBar />
      {toast}
    </ThemeRoot>
  )
}

/** 공고 카드: 누르면 공식 채용 페이지가 새 탭으로 열린다 */
/** 공고 카드: 로고·기업명 → 공고 제목(두 줄 자리) → 경력 · 지역 → 마감 + 화살표.
 *  경력·지역은 데이터에 있을 때만 보인다. 빈 자리를 두지 않고 내용만큼 높이를 잡는다. 카드 전체가 원문 공고 링크 */
function PostCard({ post, copy = false }: { post: JobPost; copy?: boolean }) {
  const left = daysLeft(post.deadline)
  const meta = [post.career, post.location].filter(Boolean).join(' · ')
  const deadline = left === null ? '상시채용' : left === 0 ? '오늘 마감' : `D-${left} · ${post.deadline!.slice(5).replace('-', '.')} 마감`
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noopener"
      // 벨트 반복용 두 번째 벌은 화면에만 보이고, 읽기 프로그램·탭 이동에서는 뺀다
      aria-hidden={copy || undefined}
      tabIndex={copy ? -1 : undefined}
      // 벨트 위 카드는 폭 고정(208px).
      // 올리면 4px 떠오르며 아래 그림자(바로가기 아이콘과 같은 반응). 그림자는 줄의 위아래 잘림 여백(16px) 안에 들어가게 작게
      className="group flex w-[208px] shrink-0 flex-col rounded-2xl border border-[#e3e9f2] bg-white p-4 transition-[translate,box-shadow,border-color] duration-200 ease-out outline-none hover:-translate-y-1 hover:shadow-[0_8px_18px_-10px_rgba(16,24,40,0.22)] focus-visible:-translate-y-1 focus-visible:border-[#3182F6]/60 focus-visible:shadow-[0_8px_18px_-10px_rgba(16,24,40,0.22)] motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
    >
      <span className="flex items-center gap-2">
        {/* 모든 로고를 같은 둥근 네모 틀에: 색 바탕이 꽉 찬 로고는 채우고, 투명 로고는 여백을 둔다 */}
        <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-[9px] border border-line bg-white">
          <img src={post.logo} alt="" width={32} height={32} className={`h-full w-full ${post.logoFill ? 'object-cover' : 'object-contain p-1'}`} draggable={false} />
        </span>
        <span className="truncate text-[13px] font-medium text-soft">{post.company}</span>
      </span>
      <p className="mt-3 line-clamp-2 text-[15px] leading-[1.4] font-semibold tracking-[-0.01em] text-paper">{post.title}</p>
      {meta && <p className="mt-1 text-[12px] leading-[1.5] text-mute">{meta}</p>}
      <span className="mt-3 flex items-center justify-between">
        <span className={`text-[12px] ${left !== null && left <= 7 ? 'font-medium text-toss' : 'text-mute'}`}>{deadline}</span>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-mute transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:text-toss group-focus-visible:text-toss" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </a>
  )
}

/** 글자 한 줄: i번째 순서로 살짝 늦게 아래에서 올라오며 나타난다.
 *  view면 화면에 들어올 때(한 번만) 시작하고, 아니면 페이지가 뜰 때 시작한다 */
function Line({ i, as = 'span', view = false, className = 'block', children }: { i: number; as?: 'span' | 'p'; view?: boolean; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const Tag = as === 'p' ? motion.p : motion.span
  const shown = { opacity: 1, y: 0 }
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      {...(view ? { whileInView: shown, viewport: { once: true, margin: '-10%' } } : { animate: shown })}
      transition={{ duration: 0.5, delay: (view ? 0 : 0.15) + i * 0.12, ease: EASE }}
    >
      {children}
    </Tag>
  )
}
