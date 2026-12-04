// 출처: perry-question-letter-final.html (편지에서 도착한 질문). 위치(%)는 원본 그대로 옮겼다.
// 페리가 봉투를 내밀면 → 덮개가 접히고(0.25초부터) → 질문지가 위로 올라온다(0.45초부터). 시간은 원본의 약 절반으로 줄였다.
// 같은 그림을 세 겹으로 쓴다: 바탕 · 덮개(삼각형만 잘라 접음) · 두 손(질문지 앞으로 보이게 손만 잘라 위에 덮음)
import { motion, useReducedMotion } from 'motion/react'
import periLetter from '../assets/brand/peri-letter.webp'

/** 질문 받은 창의 페리 장면. 창이 열릴 때마다 처음부터 재생된다(창이 새로 그려지므로). 동작 줄이기면 질문지가 올라온 마지막 모습 */
export function PeriLetter() {
  const reduce = useReducedMotion()
  const img = 'pointer-events-none absolute inset-0 h-full w-full object-contain'
  return (
    <div role="img" aria-label="페리가 봉투를 내밀고 질문지가 올라옵니다" className="relative mx-auto -mt-4 -mb-3 aspect-[1312/1199] w-[190px] max-w-full">
      <img src={periLetter} alt="" draggable={false} className={img} />
      {/* 봉투 안쪽 */}
      <div className="absolute top-[54.7%] left-[38.1%] h-[15.3%] w-[24.4%] rounded-[10%] bg-[linear-gradient(140deg,#c3dffc,#a0c4eb)] shadow-[inset_0_-2px_5px_#7198c533]" />
      {/* 질문지: 봉투에서 위로 올라왔다가 살짝 내려앉는다 */}
      <motion.div
        className="absolute top-[55.5%] left-[40%] h-[10.5%] w-[20.5%] rounded-[6%] bg-[linear-gradient(#fff,#eff5ff)] shadow-[0_0_0_1px_#d9e6f5]"
        initial={reduce ? false : { y: '0%' }}
        animate={{ y: reduce ? '-29%' : ['0%', '-37%', '-29%'] }}
        transition={{ duration: 0.6, delay: 0.45, times: [0, 0.6, 1], ease: [0.25, 0.7, 0.3, 1] }}
      >
        <span className="absolute top-[24%] left-[16%] h-[7%] w-[67%] rounded bg-[#7ba9ee]" />
        <span className="absolute top-[43%] left-[16%] h-[7%] w-[45%] rounded bg-[#bbcee8]" />
      </motion.div>
      {/* 봉투 앞면 (V자로 파인 모양) */}
      <div className="absolute top-[54.7%] left-[38.1%] h-[15.3%] w-[24.4%] rounded-[10%] bg-[linear-gradient(145deg,#bfdcf9,#a6c7ed)] shadow-[inset_0_-3px_5px_#7696c52b] [clip-path:polygon(0_15%,50%_63%,100%_15%,100%_100%,0_100%)]" />
      {/* 덮개: 그림의 삼각형 덮개만 잘라 위로 접는다 */}
      {!reduce && (
        <motion.img
          src={periLetter}
          alt=""
          draggable={false}
          className={`${img} origin-[50%_54.7%] [clip-path:polygon(38.1%_54.7%,62.5%_54.7%,50.3%_64.3%)]`}
          initial={{ scaleY: 1, opacity: 1 }}
          animate={{ scaleY: [1, 0.06, 0.06], opacity: [1, 1, 0] }}
          transition={{ duration: 0.3, delay: 0.25, times: [0, 0.8, 1], ease: 'easeInOut' }}
        />
      )}
      {/* 두 손: 질문지보다 앞에 */}
      <img
        src={periLetter}
        alt=""
        draggable={false}
        className={`${img} [clip-path:polygon(23%_55%,37%_57%,40%_62%,39%_68%,25%_69%,23%_55%,77%_55%,63%_57%,60%_62%,61%_68%,75%_69%,77%_55%)]`}
      />
    </div>
  )
}
