import { motion, useAnimationFrame, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMember } from '../lib/api'
import logoMark from '../assets/brand/logo-mark.webp'
import { AppHeader, ThemeRoot } from '../components/AppShell'
import { BrandLogo } from '../components/auth'
import { InterviewBar } from '../components/InterviewBar'
import RevealText from '../components/RevealText'
import { useSmoothScroll } from '../components/useSmoothScroll'
import { TextScreen, VideoScreen } from './landing/AppScreens'

// 크기·간격은 buttersoft.io 실측값 기준 (index.css의 --gutter, --section-space 참고)
const EASE = [0.22, 1, 0.36, 1] as const

const QUESTIONS = [
  '본인의 강점은 무엇인가요?',
  '가장 어려웠던 협업 경험은?',
  'REST와 GraphQL을 비교해 주세요',
  '실패에서 배운 점을 말해 주세요',
  '트랜잭션 격리 수준을 설명해 주세요',
  '우리 회사에 지원한 이유는?',
  '최근 해결한 가장 어려운 버그는?',
  '5년 뒤 어떤 개발자가 되고 싶나요?',
]

export default function Landing() {
  useSmoothScroll()
  const introduction = useRef<HTMLDivElement>(null)
  const [showBar, setShowBar] = useState(false)

  useLayoutEffect(() => {
    // 01. 소개가 다 보이면 표시 | 위로 돌아올 때 관성 스크롤이 끝나기 전에 숨긴다
    const update = () => {
      const hideAt = Math.min(window.innerHeight * 0.2, 180)
      if (window.scrollY <= hideAt) {
        setShowBar(false)
        return
      }
      const bottom = introduction.current?.getBoundingClientRect().bottom
      if (bottom !== undefined && bottom <= window.innerHeight - 140) setShowBar(true)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    // 앱과 같은 밝은 테마(흰 바탕 · 토스 파랑 · 새 로고)
    <ThemeRoot className="text-paper">
      <AppHeader layout="inset" />
      <Hero />
      <Statement ref={introduction} />
      <HowItWorks />
      <Why />
      <QuestionMarquee />
      <Cta />
      <Footer />
      <InterviewBar visible={showBar} />
    </ThemeRoot>
  )
}

/** 글자가 부모 너비를 정확히 채우도록 font-size를 맞춘다 */
function useFitText<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const parent = el?.parentElement
    if (!el || !parent) return
    const fit = () => {
      el.style.fontSize = '100px'
      const ratio = parent.clientWidth / el.scrollWidth
      el.style.fontSize = `${100 * ratio}px`
    }
    fit()
    document.fonts.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])
  return ref
}

function Hero() {
  const ref = useRef<HTMLElement>(null)
  const wordRef = useFitText<HTMLHeadingElement>()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  // 고정하지 않고 함께 올라가되, 큰 글자는 더 느리게(아래로 밀리며) 움직이고 흐려진다 = 시차
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '40%'])
  const wordFade = useTransform(scrollYProgress, [0, 0.8], [1, 0])
  const fade = useTransform(scrollYProgress, [0, 0.5], [1, 0])

  return (
    <section ref={ref} className="relative flex min-h-[max(min(80svh,56vw),627px)] flex-col overflow-hidden px-[var(--gutter)] pt-32 pb-10 sm:pt-24 xl:min-h-[max(min(80svh,56vw),720px)] xl:pt-[110px]">
      <motion.div style={{ opacity: wordFade }} className="w-full">
        <motion.h1
          ref={wordRef}
          style={{ y }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: EASE }}
          className="inline-flex items-center gap-[0.12em] font-['Fredoka'] leading-[0.8] font-semibold tracking-[-0.02em] whitespace-nowrap"
        >
          <img src={logoMark} alt="" className="h-[0.86em] w-[0.86em]" />
          PREPAIR
        </motion.h1>
      </motion.div>
      <motion.div
        style={{ opacity: fade }}
        className="mt-8 flex flex-col gap-1 font-['Fredoka'] text-[15px] font-semibold tracking-[0.01em] text-soft sm:flex-row sm:justify-between xl:mt-[60px] xl:text-xl"
      >
        <p>YOUR AI INTERVIEW PARTNER</p>
        <p className="sm:text-right">FROM QUESTION TO FEEDBACK</p>
      </motion.div>
      <motion.p style={{ opacity: fade }} className="mt-auto text-center font-['Fredoka'] text-[13px] font-semibold tracking-[0.02em] text-mute xl:text-[15px]">
        SCROLL DOWN ↓
      </motion.p>
    </section>
  )
}

function Statement({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  return (
    <section className="relative z-10 flex min-h-[593px] items-start overflow-hidden px-[var(--gutter)] pt-[100px] pb-[60px] xl:min-h-[100svh] xl:items-center xl:py-[120px]">
      {/* 넓은 화면: 제목·설명·소개 글 묶음을 오로라 배경(이 구역) 세로 가운데에. 위아래 여백을 같게 둔다 */}
      {/* 앱 패널과 같은 은은한 하늘·연보라·살구빛 배경 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_560px_at_10%_10%,#eaf3ff,transparent_70%),radial-gradient(1000px_600px_at_60%_30%,#f3f0ff,transparent_70%),radial-gradient(800px_520px_at_100%_80%,#fdf3ef,transparent_70%)]"
      />
      <div ref={ref} className="relative w-full">
        <motion.h2
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-10%' }}
          transition={{ duration: 0.9, ease: EASE }}
          className="text-[27px] leading-[1.35] font-bold tracking-tight break-keep xl:text-[3.15vw]"
        >
          <span className="text-[#9ca8b5]">묻고, 듣고, 짚어 주는</span> AI 면접 파트너
          <br className="hidden xl:block" /> 실제 면접<span className="text-[#9ca8b5]">이 익숙해질 때까지</span>
          <br className="hidden xl:block" /> <span className="text-toss">프리페어</span><span className="text-[#9ca8b5]">와 함께</span> 연습해요.
        </motion.h2>
        <p className="mt-4.5 max-w-[560px] text-[16px] leading-[1.6] font-normal tracking-[-0.01em] text-soft xl:mt-5.5">
          오늘 다듬은 답 하나가
          <br />
          면접장에서 꺼낼 내 이야기가 돼요.
        </p>
        <div className="mt-16 flex flex-col gap-1.5 text-sm leading-[1.6] tracking-[-0.01em] text-soft break-keep xl:mt-[clamp(66px,calc(6.25vw-6px),114px)] xl:mr-[1.4vw] xl:ml-auto xl:w-fit xl:[&>p]:whitespace-nowrap xl:text-base">
          <p>면접 준비는 대개 혼자 하게 돼요. 프리페어는 그 과정을 처음부터 끝까지 함께하는 연습 상대가 되려고 해요.</p>
          <p>내 직무에 맞춘 질문을 건네고, 내가 쓴 답을 꼼꼼히 읽고, 잘한 점과 보완할 점을 문장 위에 하나씩 짚어 줘요.</p>
          <p>짚어 준 부분을 고쳐 다시 답하면 그 기록도 함께 남아서, 내 답이 어떻게 달라졌는지 한눈에 확인할 수 있어요.</p>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const reduce = useReducedMotion()

  return (
    <section id="how" className="relative z-10 scroll-mt-28 bg-ink px-[var(--gutter)] pt-[60px] pb-16 xl:pt-[var(--section-space)]">
      <motion.h2
        initial={{ opacity: 0, y: reduce ? 0 : 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
        className="text-center font-['Fredoka'] text-[32px] leading-[1.2] font-semibold tracking-[-0.01em] md:text-[56px]"
      >
        HOW IT WORKS
      </motion.h2>
      <div className="mt-12 space-y-20 xl:mt-[clamp(72px,6.25vw,120px)] xl:space-y-[120px]">
        {[
          { label: '텍스트 면접', title: '내 직무에 맞는\n질문에 답해 보세요.', desc: '혼자서는 알기 어려웠던 내 답변의 빈틈,\nAI 면접 파트너가 바로 찾아 드려요.', Screen: TextScreen },
          { title: '화상 면접', desc: '카메라 앞에서 실전처럼 답하고,\n내 답변과 전달력에 대한 피드백을 확인해요.', Screen: VideoScreen },
        ].map(({ label, title, desc, Screen }, index) => (
          <div key={title} className={`flex flex-col gap-8 lg:items-stretch lg:gap-[3%] ${index === 1 ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>
            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10%' }}
              transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
              className={`order-2 w-full lg:order-none ${index === 0 ? 'lg:w-[65%]' : 'lg:w-[54%]'}`}
            >
              <Screen />
            </motion.div>
            <div className={`flex flex-col justify-center ${index === 1 ? 'lg:w-[40%] lg:items-end lg:text-right' : 'lg:w-[32%]'}`}>
              {label && <p className="mb-2.5 text-[14px] font-semibold tracking-[-0.01em] text-toss xl:mb-3.5 xl:text-[16px]">{label}</p>}
              <h3 className={`font-bold whitespace-pre-line ${label ? 'text-[28px] leading-[1.3] tracking-[-0.035em] xl:text-[38px]' : 'text-[22px] leading-[1.35] tracking-[-0.02em] xl:text-[30px]'}`}>{title}</h3>
              <p className={`max-w-[420px] text-[15px] whitespace-pre-line text-balance break-keep text-mute xl:text-[17px] ${label ? 'mt-3.5 leading-[1.6] font-medium tracking-[-0.015em] xl:mt-5' : 'mt-2.5 leading-[1.65]'}`}>{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Why() {
  return (
    <section className="relative z-10 bg-ink px-[var(--gutter)] pt-[100px] pb-14 xl:pt-[var(--section-space)] xl:pb-20">
      <RevealText
        className="mx-auto max-w-[1060px] text-center text-balance text-[22px] leading-[1.45] font-semibold tracking-[-0.02em] xl:text-[32px]"
        text="면접장에는 혼자 들어가지만, 준비까지 혼자 할 필요는 없습니다."
      />
      <Slogan />
    </section>
  )
}

/** 슬로건: 로고 글씨(Fredoka). PRE · PAIR는 토스 파랑 단색, 사이 글자는 연한 회색.
 *  스크롤하면 사이 글자가 접혀 사라지고 PRE와 PAIR가 붙어 PREPAIR가 된다 (움직임 줄이기면 그대로) */
function Slogan() {
  const ref = useRef<HTMLParagraphElement>(null)
  const mid = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.75', 'start 0.3'] })
  const fold = useTransform(scrollYProgress, [0.2, 1], [1, 0])
  const width = useMotionTemplate`calc(var(--w) * ${fold})`
  // 사이 글자의 원래 폭을 재 두고, 접힘 비율(fold)을 곱해 폭을 줄인다
  useLayoutEffect(() => {
    const el = mid.current
    if (!el) return
    const measure = () => el.style.setProperty('--w', `${(el.firstElementChild as HTMLElement).offsetWidth}px`)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const grad = 'text-toss'

  return (
    <motion.p
      ref={ref}
      aria-label="PREPARE WITH YOUR PAIR"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10%' }}
      transition={{ duration: 0.9, ease: EASE }}
      className="mt-3 flex justify-center font-['Fredoka'] text-[clamp(22px,7vw,34px)] whitespace-nowrap leading-[1.1] font-semibold tracking-[-0.01em] xl:mt-4 xl:text-[72px]"
    >
      <span aria-hidden className={grad}>PRE</span>
      <motion.span
        ref={mid}
        aria-hidden
        style={reduce ? undefined : { width, opacity: fold }}
        className="inline-block overflow-hidden text-[#e0e4e9]"
      >
        <span className="inline-block whitespace-pre">PARE WITH YOUR </span>
      </motion.span>
      <span aria-hidden className={grad}>PAIR</span>
    </motion.p>
  )
}

function QuestionMarquee() {
  const items = [...QUESTIONS, ...QUESTIONS]
  return (
    <section className="relative z-10 overflow-hidden bg-ink pb-[60px] xl:pb-[var(--section-space)]" aria-label="질문 예시">
      <div className="animate-marquee flex w-max gap-4">
        {items.map((q, i) => (
          <span
            key={i}
            aria-hidden={i >= QUESTIONS.length}
            className={`rounded-full border px-7 py-4 text-sm whitespace-nowrap xl:text-base ${i % 3 === 1 ? 'border-toss bg-toss text-white' : 'border-line bg-card text-soft'}`}
          >
            Q. {q}
          </span>
        ))}
      </div>
    </section>
  )
}

function Cta() {
  const member = useMember()

  return (
    <section className="relative z-10 flex min-h-[322px] flex-col items-center overflow-hidden bg-ink px-[var(--gutter)] pt-[100px] pb-20 text-center xl:min-h-[520px] xl:justify-center">
      <Rings />
      <div className="relative">
        <h2 className="text-xl leading-[1.4] font-bold tracking-tight xl:text-[33px]">면접 준비, 오늘부터 시작해 볼까요?</h2>
        <p className="mt-2 text-sm leading-[1.4] text-mute xl:text-base">관심 있는 분야의 질문을 받아 보고, 내 답변에 대한 피드백을 확인해 보세요.</p>
        <Link
          to={member ? '/app/answer' : '/login'}
          className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-toss px-7 py-3 font-['Fredoka'] text-[16px] font-semibold tracking-[0.02em] text-white transition-colors duration-300 hover:bg-toss-hover xl:mt-10 xl:text-[18px]"
        >
          START NOW
          <svg viewBox="0 0 24 24" className="h-[0.8em] w-[0.8em]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m9 5 7 7-7 7" />
          </svg>
        </Link>
      </div>
    </section>
  )
}

const RING_YS = [110, 210, 310, 410]
const RING_RX = 340
const RING_RY = 64

function Rings() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      <svg viewBox="0 0 720 520" className="w-[min(900px,140vw)]" fill="none">
        {RING_YS.map((cy) => (
          <ellipse key={cy} cx={360} cy={cy} rx={RING_RX} ry={RING_RY} stroke="#e3e7ec" />
        ))}
        <OrbitDot />
      </svg>
    </div>
  )
}

/** 맨 위 링을 따라 도는 파란 점 */
function OrbitDot() {
  const cx = useMotionValue(360 - RING_RX)
  const cy = useMotionValue(RING_YS[0])
  useAnimationFrame((t) => {
    const a = (t / 18000) * Math.PI * 2 + Math.PI
    cx.set(360 + Math.cos(a) * RING_RX)
    cy.set(RING_YS[0] + Math.sin(a) * RING_RY)
  })
  return <motion.circle cx={cx} cy={cy} r={4} fill="var(--color-toss)" />
}

function Footer() {
  return (
    <footer className="relative z-10 bg-ink px-[var(--gutter)] pt-10 pb-[calc(10rem+env(safe-area-inset-bottom))] xl:pt-[clamp(64px,4.167vw,80px)]">
      <div className="flex flex-col justify-between gap-3 border-t border-line pt-8 text-xs leading-[1.4] text-mute xl:flex-row">
        <BrandLogo size={15} nudge={false} />
        <span className="flex items-center gap-4">
          <Link to="/privacy" className="transition-colors hover:text-paper">
            개인정보처리방침
          </Link>
          <Link to="/terms" className="transition-colors hover:text-paper">
            이용약관
          </Link>
          <span className="text-dim">© 2026 PREPAIR</span>
        </span>
      </div>
    </footer>
  )
}
