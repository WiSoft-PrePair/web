import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { AppHeader, Panel, ThemeRoot } from '../components/AppShell'
import InterviewPreparation from '../components/InterviewPreparation'
import { SidebarIcon } from '../components/SidebarIcon'
import { InterviewEmptyState } from '../components/InterviewEmptyState'
import { VideoTagFilter } from '../components/VideoTagFilter'

export default function InterviewStart() {
  const [collapsed, setCollapsed] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [tag, setTag] = useState('전체')
  const filtering = tag !== '전체'
  // 빈 화면: 제목 → 설명이 차례로 올라온다 (동작 줄이기면 바로 보임)
  const reduce = useReducedMotion()
  const rise = (i: number) => ({
    initial: reduce ? false : { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: 0.1 + i * 0.12, ease: [0.22, 1, 0.36, 1] as const },
  })

  return (
    <ThemeRoot className="min-h-svh text-soft">
      <AppHeader layout="inset" />
      <Panel>
        <button
          type="button"
          aria-label={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          title={collapsed ? '사이드바 펴기' : '사이드바 접기'}
          aria-expanded={!collapsed}
          aria-controls="video-interview-sidebar"
          onClick={() => {
            setPreparing(false)
            setCollapsed((value) => !value)
          }}
          className={`z-[6] hidden h-8 w-8 place-items-center rounded-lg text-mute transition-[translate,color] duration-300 hover:text-paper focus-visible:outline-2 focus-visible:outline-toss motion-reduce:transition-none sm:grid ${collapsed ? 'absolute top-[24px] left-[calc(3.5rem-12px)] translate-x-[10px] xl:left-[calc(3.5rem-36px)]' : 'fixed top-[76px] left-14 translate-x-[132px] lg:translate-x-[196px]'}`}
        >
          <SidebarIcon />
        </button>
        <div className="flex flex-col px-4 pt-6 pb-4 sm:block sm:px-0 sm:pt-0">
          <aside
            id="video-interview-sidebar"
            aria-labelledby="video-interview-title"
            className={`order-2 mt-4 flex flex-col sm:mt-0 sm:fixed sm:top-[52px] sm:bottom-3 sm:left-3 sm:z-[5] sm:w-[224px] lg:w-[288px] sm:rounded-[32px] sm:border-8 sm:border-r-0 sm:border-white sm:bg-[radial-gradient(420px_360px_at_0%_0%,#eaf3ff,transparent_75%),linear-gradient(150deg,#f8faff,#f8f5ff)] sm:px-3 sm:pt-4 sm:pb-1 sm:shadow-[0_10px_40px_-16px_rgba(79,76,254,0.18)] sm:transition-[translate,visibility] sm:duration-300 motion-reduce:transition-none ${collapsed ? 'sm:invisible sm:-translate-x-[calc(100%+12px)]' : ''}`}
          >
            <h1 id="video-interview-title" className="mb-1 flex min-h-8 items-center px-2 text-[17px] font-semibold tracking-tight text-paper">
              화상 면접
            </h1>
            <div className="mx-2 mt-2 border-b border-tint/10" aria-hidden />
            <VideoTagFilter active={tag} onChange={setTag} />
            <InterviewPreparation open={preparing} onOpenChange={setPreparing} />
          </aside>
          <main className={`order-1 min-w-0 px-4 sm:pt-10 sm:pr-5 lg:pr-8 sm:transition-[padding] sm:duration-300 motion-reduce:transition-none ${collapsed ? 'sm:pl-5 lg:pl-8' : 'sm:pl-[252px] lg:pl-[316px]'}`}>
            {filtering ? <div className="flex min-h-[32svh] flex-col items-center justify-center py-8 text-center sm:mt-[36px] sm:min-h-[60svh] sm:py-0">
                <motion.p {...rise(0)} className="text-[18px] font-semibold tracking-tight text-paper">조건에 맞는 면접 기록이 없어요</motion.p>
                <motion.p {...rise(1)} className="mt-2 text-[12px] text-mute">태그를 바꿔 보세요.</motion.p>
            </div> : <InterviewEmptyState kind="video" />}
          </main>
        </div>
      </Panel>
    </ThemeRoot>
  )
}
