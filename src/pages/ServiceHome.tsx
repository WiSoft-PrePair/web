import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useEffect } from 'react'
import { Link } from 'react-router'
import jobs from '../assets/icons/jobs.webp'
import reward from '../assets/icons/reward.webp'
import text from '../assets/icons/text.webp'
import video from '../assets/icons/video.webp'
import { AppHeader, Panel, ThemeRoot, useSoon } from '../components/AppShell'
import { HeroTablet } from '../components/HeroTablet'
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
  const reduce = useReducedMotion() // 동작 줄이기면 공고 벨트를 멈추고 손으로 넘기게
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
        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-[55fr_45fr] md:gap-12 md:pt-10 md:[@media(max-height:860px)]:pt-5">
          {/* 넓은 화면: 히어로는 아래 공고와 같은 너비. 글 55% · 캐릭터 45% 두 열, 제목 왼쪽 선은 공고 제목과 같다.
              캐릭터 그림은 보이는 몸체가 이미지 가운데에 있어(투명 여백 위 32 · 아래 33px / 640), 세로 가운데 정렬만으로 글 묶음과 중심이 맞는다. 글은 눈으로 보기에 맞춰 오른쪽 100px · 위 8px (설명이 빠져 가운데 정렬로 내려간 만큼 되돌림) */}
          <div className="md:translate-x-[100px] md:-translate-y-[8px]">
            {/* 제목 두 줄 → 설명 순서로 0.12초씩 아래에서 올라오며 나타난다 (동작 줄이기면 바로) */}
            {/* 단어별 색 대비로 읽는 리듬: 회색(혼자 하던 · 이제 · 와 함께)과 검정(면접 준비, · PrePair)이 번갈아 핵심 단어만 진하게. 브랜드 파랑은 위 배지가 맡는다. 굵기는 하나로, 자간은 살짝 풀고 단어 간격은 조금 넓혀 색이 바뀌어도 한 문장으로 이어지게 */}
            {/* 소개 배지: 제목 왼쪽 선에 맞춘 캡슐. 흰 반투명 + 아주 옅은 파란 테두리 + 부드러운 그림자로 배경 위에 살짝 뜬다. 제목보다 작게 */}
            <Line
              i={0}
              className="inline-flex h-[35px] items-center rounded-full border border-[#3182F6]/15 bg-white/70 px-5 text-[13px] font-semibold tracking-[-0.01em] text-[#3182F6] shadow-[0_6px_20px_-8px_rgba(49,130,246,0.28)] backdrop-blur-sm md:h-10 md:text-[14px]"
            >
              신입 개발자를 위한 AI 면접 파트너
            </Line>
            <h1 className="mt-5 text-[32px] leading-[1.25] font-extrabold tracking-[-0.04em] [word-spacing:0.04em] text-[#191F28] sm:text-[44px] lg:text-[48px]">
              <Line i={1}>
                <span className="text-[#87939F]">혼자 하던</span> 면접 준비,
              </Line>
              <Line i={2}>
                <span className="text-[#87939F]">이제</span> PrePair<span className="text-[#87939F]">와 함께</span>
              </Line>
            </h1>
          </div>
          {/* 캐릭터 칸 뒤에만 옅은 하늘색 빛 (캐릭터보다 조금 크게, 글자·아래쪽은 흰색에 가깝게).
              글이 먼저(왼쪽·모바일은 위), 캐릭터는 오른쪽(모바일은 아래). 캐릭터 칸 위쪽은 투명한 빈 공간이라 모바일에선 글 쪽으로 당긴다. 넓은 화면은 오른쪽 열 가운데 */}
          <div className="relative -mt-4 md:mt-0">
            <div aria-hidden className="pointer-events-none absolute -inset-[10%] [background:radial-gradient(closest-side,#e9f2ff,rgba(233,242,255,0.55)_55%,transparent)]" />
            {/* 그림 위아래 투명 여백이 약 10%라, 폭을 이전 캐릭터와 비슷한 크기로 보이게 잡는다 */}
            <div className="relative mx-auto w-[min(86%,360px)]">
              <HeroTablet />
            </div>
          </div>
        </section>

        {/* 바로가기: 전체 가운데. 넓은 화면은 캐릭터 칸 아래 투명 여백(약 62px)을 빼고 실제 몸체 아래에서 약 62px 떨어지게 */}
        <nav aria-label="면접 바로가기" className="mt-2 flex justify-center gap-6 sm:gap-10 md:mt-9">
          {[
            { to: '/app/answer', label: '텍스트 면접', icon: text },
            { to: '/app/interview/new', label: '화상 면접', icon: video },
          ].map((m) => (
            <Link key={m.to} to={m.to} className="group flex w-20 flex-col items-center gap-3 outline-none">
              <img
                src={m.icon}
                alt=""
                width={50}
                height={50}
                className="block h-[50px] w-[50px] transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:-translate-y-1 group-focus-visible:scale-105 group-active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
                draggable={false}
              />
              <span className="text-[12.5px] leading-none font-medium whitespace-nowrap text-[#4e5968] transition-colors group-hover:text-paper group-focus-visible:text-paper">{m.label}</span>
            </Link>
          ))}
          {/* 페이지가 생기면 위 목록으로 옮긴다 */}
          {[
            { label: '공고 관리', icon: jobs },
            { label: '리워드 샵', icon: reward },
          ].map(({ label, icon }) => (
            <button key={label} type="button" onClick={() => soon(label)} className="group flex w-20 flex-col items-center gap-3 outline-none">
              <img
                src={icon}
                alt=""
                width={50}
                height={50}
                className="block h-[50px] w-[50px] transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:-translate-y-1 group-focus-visible:scale-105 group-active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
                draggable={false}
              />
              <span className="text-[12.5px] leading-none font-medium whitespace-nowrap text-[#4e5968] transition-colors group-hover:text-paper group-focus-visible:text-paper">{label}</span>
            </button>
          ))}
        </nav>

        {posts.length > 0 && (
          <section aria-label="개발자 공고" className="mt-28 md:mt-32 md:[@media(max-height:860px)]:mt-24">
            {/* 가운데 큰 제목: 작은 윗줄(파랑, 굵게) + 두 줄 크고 굵은 제목. 윗줄 ↔ 제목 간격을 제목 두 줄 사이 간격과 눈으로 같게 */}
            <div className="text-center">
              {/* 히어로 제목처럼 윗줄 → 제목 1줄 → 2줄이 차례로 올라온다. 이 구역은 스크롤해 보일 때 시작 */}
              <Line i={0} view as="p" className="text-[13px] font-extrabold tracking-[-0.01em] text-[#3182F6] md:text-[14px]">
                목표 기업이 정해졌다면
              </Line>
              <h2 className="text-[23px] leading-[1.35] font-extrabold tracking-[-0.03em] text-[#191F28] md:text-[30px]">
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
      </motion.main>
      </Panel>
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
