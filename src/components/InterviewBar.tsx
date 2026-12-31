import { Link } from 'react-router'

const button =
  'grid h-11 place-items-center rounded-xl text-[14px] font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-toss'

export function InterviewBar({ visible = true }: { visible?: boolean }) {
  const animation = visible
    ? 'translate-y-0 scale-100 opacity-100 blur-none duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
    : 'translate-y-[32px] scale-[0.97] opacity-0 blur-[6px] duration-[350ms] ease-in-out'

  return (
    <nav
      id="interview-bar"
      tabIndex={-1}
      inert={!visible}
      aria-label="면접 연습"
      className={`focus:outline-2 focus:outline-offset-4 focus:outline-toss/50 transition-[opacity,translate,scale,filter] motion-reduce:transition-none ${animation} fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-1/2 z-20 flex w-[calc(100%-32px)] max-w-[472px] -translate-x-1/2 flex-col items-center gap-3 rounded-[28px] border border-[#e9edf2] bg-white/95 p-3 shadow-[0_2px_22px_rgba(28,45,76,0.08)] backdrop-blur-xl min-[480px]:bottom-[calc(38px+env(safe-area-inset-bottom))] min-[480px]:flex-row min-[480px]:justify-between min-[480px]:rounded-full min-[480px]:py-[15px] min-[480px]:pr-6 min-[480px]:pl-9`}
    >
      <p className="text-left tracking-[-0.02em] whitespace-nowrap">
        <span className="block text-xs font-medium leading-4 text-[#596574]">프리페어와 면접 연습하고</span>
        <span className="-ml-[0.5px] block text-base leading-[22px] font-bold text-[#252b35]">이번엔 최종 합격!</span>
      </p>
      <div className="grid w-full grid-cols-2 gap-2 min-[480px]:w-[216px]">
        <Link to="/app/answer" className={`${button} bg-[#f2f4f6] text-[#333d4b] hover:bg-[#e5e8eb]`}>
          텍스트 면접
        </Link>
        <Link to="/app/interview" className={`${button} bg-toss text-white hover:bg-toss-hover`}>
          화상 면접
        </Link>
      </div>
    </nav>
  )
}
