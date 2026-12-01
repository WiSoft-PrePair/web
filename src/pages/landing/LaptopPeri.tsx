import { motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import appMain from '../../assets/landing-app-main.webp'
import appTextMenu from '../../assets/landing-app-text-menu.webp'
import appTextModal from '../../assets/landing-app-text-modal.webp'
import appText from '../../assets/landing-app-text.webp'

/** 랜딩 HOW IT WORKS 01: 노트북에 띄운 실제 PrePair 화면(캡처)으로 질문을 받는 과정을 보여 주는 제품 데모.
 *  메인 → 텍스트 면접 → 새 질문 받기 → 문제 해결 → 받은 질문 창. 실제 브라우저 크기(1440×790)로 찍어 확대 없이 그대로 보여 준다.
 *  섹션이 절반쯤 보이는 동안 계속 반복 재생(한 번 약 5.5초 + 받은 질문 창에서 3초 머묾), 화면 밖이면 멈춘다. 커서는 연출용이라 누를 수 없다.
 *  동작 줄이기면 마지막 장면을 바로 보여 준다 */
const QUESTION = '백그라운드 작업을 등록했지만 실행 결과가 나오지 않았던 경험을 말해 주세요. 등록, 전달, 실행, 결과 저장 중 어느 단계에서 멈췄는지 어떻게 확인했나요?'

/** 카드 폭에 비례하는 크기 (기준: 데스크톱 카드 폭 655px). min은 좁은 화면에서의 최소값. MockCards와 같은 방식 */
const cq = (px: number, min = 0) => `max(${min}px, ${(px / 6.55).toFixed(3)}cqw)`

// 단계와 시작 시각(ms)
// 0 메인 · 1 커서→텍스트 면접 · 2 클릭 · 3 텍스트 면접 화면 · 4 커서→새 질문 받기 · 5 클릭(메뉴) · 6 커서→문제 해결 · 7 클릭 · 8 받은 질문 창(정지)
// 커서는 0.8초 동안 움직이고, 누르기 전 0.2초쯤 멈칫한다
const AT = [0, 600, 1600, 1850, 2450, 3450, 4050, 4950, 5300]
const DONE = 8
// 받은 질문 창에서 머무는 시간(ms). 그 뒤 처음부터 다시
const HOLD = 3000

// 캡처(1440×790 화면을 2배로) 안의 자리(가운데, 0~1)
const SPOT = {
  start: { x: 0.8, y: 0.9 },
  text: { x: 0.367, y: 0.563 }, // 메인 '텍스트 면접' 아이콘
  ask: { x: 0.111, y: 0.942 }, // '새 질문 받기' 버튼
  tag: { x: 0.111, y: 0.725 }, // 메뉴 '문제 해결'
  answer: { x: 0.54, y: 0.674 }, // 받은 질문 창 '지금 답하기'
}

const SHOTS = [appMain, appText, appTextMenu, appTextModal]

/** 단계마다: 보여 줄 화면(SHOTS 번호), 커서 자리 */
function frameOf(p: number) {
  const shot = p < 3 ? 0 : p < 5 ? 1 : p < DONE ? 2 : 3 // SHOTS 순서
  const cursor = p >= DONE ? SPOT.answer : p >= 6 ? SPOT.tag : p >= 4 ? SPOT.ask : p >= 1 ? SPOT.text : SPOT.start
  return { shot, cursor, pressed: p === 2 || p === 5 || p === 7 }
}

export function LaptopPeri() {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const seen = useInView(box, { amount: 0.5 })
  const [phase, setPhase] = useState(0)
  const [round, setRound] = useState(0)

  // 보이는 동안 반복: 단계를 차례로 넘기고, 받은 질문 창에서 잠깐 머문 뒤 처음(메인)부터 다시
  useEffect(() => {
    if (!seen || reduce) return
    const ids = AT.slice(1).map((ms, i) => window.setTimeout(() => setPhase(i + 1), ms))
    ids.push(
      window.setTimeout(() => {
        setPhase(0)
        setRound((r) => r + 1)
      }, AT[DONE] + HOLD),
    )
    return () => ids.forEach((id) => window.clearTimeout(id))
  }, [seen, reduce, round])

  const p = reduce ? DONE : phase
  const f = frameOf(p)

  return (
    <div
      ref={box}
      role="img"
      aria-label={`PrePair에서 질문을 받는 장면. 텍스트 면접에서 새 질문 받기를 누르고 문제 해결을 고르면 질문이 도착한다: ${QUESTION}`}
      className="@container relative w-full overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-30px_rgba(16,24,40,0.35)]"
    >
      {/* 카드 전체가 브라우저 창: 맨 위 맥 상단 바(신호등 버튼 + 주소창) */}
      <div aria-hidden className="relative z-10 flex items-center border-b border-[#e6e9ee] bg-[#f3f4f6]" style={{ height: cq(30, 24), gap: cq(7, 5), padding: `0 ${cq(14, 10)}` }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <span key={c} className="aspect-square rounded-full" style={{ width: cq(10, 8), background: c }} />
        ))}
        <span className="mx-auto flex items-center justify-center rounded-md bg-white text-[#6b7684]" style={{ width: '38%', height: cq(18, 15), fontSize: cq(10, 9) }}>
          prepair.app
        </span>
        <span style={{ width: cq(44, 34) }} />
      </div>

      {/* 페이지 영역: 높이는 캡처 비율 그대로 */}
      <div aria-hidden className="relative overflow-hidden bg-white">
        <div className="relative">
          {/* 위치(%)는 캡처 이미지 기준: 이미지와 같은 크기의 상자 안에 커서·고리를 둔다 */}
          {/* 화면 캡처들을 겹쳐 두고 지금 화면만 보이게: 바뀔 때 깜빡임 없이 겹치며 넘어간다 (첫 장이 크기를 잡는다) */}
          {SHOTS.map((src, i) => (
            <motion.img
              key={src}
              src={src}
              alt=""
              width={2880}
              height={1580}
              className={`block w-full ${i === 0 ? 'relative' : 'absolute inset-0'}`}
              initial={false}
              animate={{ opacity: f.shot === i ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : f.shot === 3 ? 0.3 : 0.4, ease: 'easeOut' }}
            />
          ))}
          {/* 메뉴의 '문제 해결'을 누를 때 그 줄이 옅게 칠해진다 */}
          {p === 7 && <span className="absolute rounded-md bg-[#3182f6]/10" style={{ left: '2.6%', top: '69.1%', width: '16.9%', height: '6.8%' }} />}
          {/* 누른 자리에서 퍼지는 고리 */}
          {f.pressed && (
            <motion.span
              key={p}
              className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#3182f6]/60"
              style={{ left: `${f.cursor.x * 100}%`, top: `${f.cursor.y * 100}%` }}
              initial={{ width: 0, opacity: 1 }}
              animate={{ width: cq(30, 18), opacity: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
          )}
          {/* 커서: 다음 누를 자리로 천천히, 누를 때 살짝 작아진다 */}
          <motion.svg
            viewBox="0 0 24 24"
            className="absolute drop-shadow-[0_2px_2px_rgba(0,0,0,0.25)]"
            style={{ width: cq(14, 10), height: cq(14, 10) }}
            initial={false}
            animate={{ left: `${f.cursor.x * 100}%`, top: `${f.cursor.y * 100}%`, scale: f.pressed ? 0.85 : 1 }}
            // 가로·세로 속도 곡선을 다르게 줘서 사람 손처럼 살짝 휘어 움직인다
            transition={reduce ? { duration: 0 } : { left: { duration: 0.8, ease: [0.5, 0, 0.2, 1] }, top: { duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }, scale: { duration: 0.12 } }}
          >
            <path d="M5 2.5v16.2l4.1-3.9 2.7 6.2 2.9-1.3-2.7-6.1h5.8z" fill="#111" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
          </motion.svg>
        </div>
      </div>
    </div>
  )
}

