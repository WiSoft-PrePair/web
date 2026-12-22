import { motion, useAnimationFrame, useReducedMotion } from 'motion/react'
import { useRef } from 'react'
import { Link } from 'react-router'
import interviewRoom from '../assets/interview-room.png'

export function ServiceHero() {
  const reduce = useReducedMotion()
  const reveal = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] as const } },
  }
  return (
    <section aria-labelledby="service-hero-title" className="mx-auto grid max-w-[1280px] items-center gap-6 px-5 pt-8 pb-8 sm:min-h-[420px] sm:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] sm:gap-4 sm:px-8 lg:min-h-[640px] lg:grid-cols-[minmax(0,52fr)_minmax(0,48fr)] lg:gap-8 lg:px-12 lg:py-8 xl:min-h-[660px] xl:grid-cols-[minmax(0,48fr)_minmax(0,52fr)] 2xl:min-h-[680px]">
      <motion.div initial={reduce ? false : 'hidden'} animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: reduce ? 0 : 0.1 } } }} className="min-w-0 text-left">
        <motion.p variants={reveal} className="pl-[2px] text-[12px] leading-5 font-medium lg:text-[13px] tracking-[-0.01em] text-[#3182f6]">신입 개발자를 위한 AI 면접 파트너</motion.p>
        <motion.h1 variants={reveal} id="service-hero-title" className="mt-[20px] text-[32px] leading-[1.25] font-[750] tracking-[-0.045em] break-keep text-[#252B35] sm:mt-4 sm:text-[clamp(28px,3.9vw,44px)]">
          <span className="block">면접장에 들어가기 전,</span>
          <span className="block">PrePair와 먼저 연습해 보세요.</span>
        </motion.h1>
        <motion.p variants={reveal} className="mt-5 pl-[2px] text-[14px] lg:mt-7 leading-[1.8] font-normal tracking-[-0.01em] break-keep text-[#737D89] lg:text-[16px]">
          내 직무에 맞는 질문과 AI 피드백으로,
          <br />
          혼자 준비하기 막막했던 면접을 함께 준비해요.
        </motion.p>
        <motion.div variants={reveal} className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 lg:mt-8 lg:gap-x-6">
          <Link to="/app/interview/new" className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#3182F6] px-4 text-[13px] lg:h-12 lg:rounded-[10px] lg:px-6 lg:text-[14px] font-semibold text-white transition-colors duration-[180ms] ease-out hover:bg-[#2474E5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-toss/50">화상 면접 시작하기</Link>
          <Link to="/app/answer" className="group inline-flex items-center gap-1 rounded-sm py-2 text-[13px] font-medium text-[#596574] transition-colors duration-[180ms] hover:text-[#3182F6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-toss/40">텍스트로 연습하기 <span aria-hidden className="inline-block transition-transform duration-[180ms] ease-out group-hover:translate-x-[3px] motion-reduce:transform-none">→</span></Link>
        </motion.div>
      </motion.div>
      <InterviewRoomVisual />
    </section>
  )
}

/** prepair-hero-motion.html의 초침 좌표와 1초 단위 움직임을 그대로 사용한다. */
function InterviewRoomVisual() {
  const reduce = useReducedMotion()
  const hand = useRef<SVGGElement>(null)
  const elapsed = useRef(0)
  const previousTick = useRef(0)
  useAnimationFrame((_, delta) => {
    if (reduce || document.hidden) return
    elapsed.current += Math.min(delta / 1000, 0.1)
    const tick = Math.floor(elapsed.current) % 60
    if (tick === previousTick.current) return
    previousTick.current = tick
    hand.current?.setAttribute('transform', `rotate(${tick * 6} 425 352)`)
  })
  return (
    <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.65, delay: reduce ? 0 : 0.12 }} className="relative mx-auto w-full min-w-0 max-w-[320px] sm:max-w-none lg:w-[94%]">
      <img src={interviewRoom} alt="면접관과 지원자가 마주 앉아 대화하는 3D 미니어처 면접실" width={1312} height={1199} fetchPriority="high" decoding="async" draggable={false} className="block h-auto w-full object-contain" />
      <svg viewBox="0 0 1312 1199" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        <g ref={hand}>
          <path d="M425 360 L425 313" fill="none" stroke="#7c99b8" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="425" cy="352" r="2.7" fill="#6b859f" />
        </g>
      </svg>
    </motion.div>
  )
}
