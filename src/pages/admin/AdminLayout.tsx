import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import logoMark from '../../assets/brand/logo-mark.webp'
import { type GeneratePreset, GenerateSheet } from '../../components/admin/sheets'
import { ThemeRoot } from '../../components/AppShell'
import { SidebarIcon } from '../../components/SidebarIcon'
import { TAGS } from '../../data/questions'
import { fetchRuns, isActive, latestBatch } from '../../lib/adminApi'
import { logout } from '../../lib/api'
import { type AdminContext, errorText } from '../../lib/useAdminData'

const MENU = [
  {
    title: '회원',
    items: [
      { to: '/admin/members', label: '회원 현황', icon: 'M14.5 20v-1.5A4.5 4.5 0 0 0 10 14H7a4.5 4.5 0 0 0-4.5 4.5V20M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4.4a3.5 3.5 0 0 1 0 6.2M17.5 14.2a4.5 4.5 0 0 1 4 4.5V20' },
    ],
  },
  {
    title: '텍스트 면접',
    items: [
      { to: '/admin', label: '질문 현황', icon: 'M3 3.5V19a1.5 1.5 0 0 0 1.5 1.5H21M8 16v-5m5 5V4.5M18 16V8' },
      { to: '/admin/runs', label: '질문 생성', icon: 'M5.5 9h13a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM6 6h12M8.5 3h7' },
      { to: '/admin/questions', label: '질문 관리', icon: 'M8 3h8l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2Zm7 0v5h5M8 12h8m-8 4h5' },
    ],
  },
  {
    title: '화상 면접',
    items: [
      { to: '/admin/video-sets', label: '세트 관리', icon: 'M4.5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm11 4.5 6-3.5v10l-6-3.5' },
    ],
  },
]

/** 관리자 화면 공통 틀: 왼쪽 메뉴(좁은 화면은 위) + 본문. 생성 창과 알림은 어느 화면에서나 쓰므로 여기에 둔다 */
export default function AdminLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [preset, setPreset] = useState<GeneratePreset | null>(null)
  const [running, setRunning] = useState(false)
  const [version, setVersion] = useState(0)
  const [toast, setToast] = useState<{ text: string; undo?: () => Promise<void> } | null>(null)
  const timer = useRef(0)

  const notify = useCallback((text: string, undo?: () => Promise<void>) => {
    window.clearTimeout(timer.current)
    setToast({ text, undo })
    timer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2600)
  }, [])
  // 누르면 알림부터 닫아 두 번 되돌리지 않게 한다
  const runUndo = (undo: () => Promise<void>) => {
    window.clearTimeout(timer.current)
    setToast(null)
    undo().catch((err) => notify(`되돌리지 못했어요. ${errorText(err)}`))
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // 중괄호가 필요하다: 최신 크롬의 scrollTo는 값을 돌려줘서, 그대로 반환하면 React가 정리 함수로 부른다
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // 들어올 때 진행 중인 생성이 있는지 보고, 있으면 끝날 때까지 2초마다 확인한다
  useEffect(() => {
    let stopped = false
    let next = 0
    const check = async () => {
      const batch = await fetchRuns().then(latestBatch, () => undefined)
      if (stopped) return
      if (batch?.some(isActive)) {
        setRunning(true)
        next = window.setTimeout(check, 2000)
      } else if (batch) {
        setRunning(false)
        if (running) {
          setVersion((v) => v + 1)
          notify(`질문 ${batch.flatMap((r) => r.tags).reduce((sum, t) => sum + t.saved, 0)}개를 만들었어요. 검토한 뒤 공개해 주세요`)
        }
      } else if (running) {
        next = window.setTimeout(check, 2000)
      }
    }
    void check()
    return () => {
      stopped = true
      window.clearTimeout(next)
    }
  }, [running, notify])

  // 긴 화면과 짧은 화면을 오갈 때 스크롤바가 생겼다 없어지며 화면이 옆으로 밀리지 않게 자리를 늘 비워 둔다
  useLayoutEffect(() => {
    document.documentElement.style.scrollbarGutter = 'stable'
    return () => {
      document.documentElement.style.scrollbarGutter = ''
    }
  }, [])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const started = useCallback(() => setRunning(true), [])
  const context = useMemo<AdminContext>(
    () => ({ version, refresh, running, started, notify, openGenerate: ({ job = 'BACKEND', tags = [...TAGS] } = {}) => setPreset({ jobs: [job], tags }) }),
    [version, refresh, running, started, notify],
  )

  return (
    // overflow-x-clip은 sticky를 막지 않는다.
    <ThemeRoot className="min-h-svh text-soft lg:flex">
      <button
        type="button"
        aria-label={collapsed ? '사이드바 펴기' : '사이드바 접기'}
        title={collapsed ? '사이드바 펴기' : '사이드바 접기'}
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((value) => !value)}
        className={`fixed top-[20px] left-[14px] z-10 hidden size-9 place-items-center rounded-lg text-mute transition-[translate,color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-paper motion-reduce:transition-none lg:grid ${collapsed ? 'bg-[#fafbfc]' : 'translate-x-[154px]'}`}
      >
        <SidebarIcon />
      </button>
      <header className={`flex flex-wrap items-center border-b border-[#e9ebef] bg-ink px-4 sm:px-6 lg:sticky lg:top-0 lg:h-svh lg:w-[216px] lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:border-r lg:border-b-0 lg:bg-[#f6f7f9] lg:px-[14px] lg:py-[20px] lg:transition-[margin-left,visibility] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)] lg:motion-reduce:transition-none ${collapsed ? 'lg:invisible lg:-ml-[216px]' : ''}`}>
        <Link to="/admin" className="flex h-14 items-center gap-2 lg:ml-[9px] lg:h-9 lg:w-fit">
          <img src={logoMark} alt="" width={24} height={24} className="size-6 lg:size-[25px]" />
          <span className="font-['Fredoka'] text-[21px] font-semibold text-[#121826] lg:text-[22px]">PREPAIR</span>
        </Link>
        <nav aria-label="관리자 메뉴" className="flex w-full justify-between gap-2 pb-2 sm:justify-start sm:gap-6 lg:mt-[28px] lg:min-h-0 lg:flex-col lg:gap-[24px] lg:overflow-y-auto lg:pb-0">
          {MENU.map((group) => (
            <div key={group.title} className="contents lg:flex lg:shrink-0 lg:flex-col lg:gap-[3px]">
              <div className="mb-[3px] hidden px-[10px] text-[12px] leading-[18px] font-medium text-mute lg:block">
                {group.title}
              </div>
              {group.items.map((m) => (
                <NavLink
                  key={m.to}
                  to={m.to}
                  end={m.to === '/admin'}
                  className={({ isActive }) => `flex h-10 items-center gap-[10px] text-[14px] whitespace-nowrap transition-colors lg:h-[36px] lg:rounded-[7px] lg:px-[10px] ${isActive ? 'font-medium text-paper lg:bg-[#e7e9ed]' : 'font-medium text-soft hover:text-paper'}`}
                >
                  <svg viewBox="0 0 24 24" className="hidden size-[17px] shrink-0 lg:block" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={m.icon} /></svg>
                  {m.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button
          type="button"
          aria-label="로그아웃"
          title="로그아웃"
          onClick={() => void logout().then(() => navigate('/login', { replace: true }))}
          className="mt-auto -ml-[1px] hidden size-[39px] shrink-0 place-items-center self-start text-mute transition-colors hover:text-paper lg:grid"
        >
          <svg viewBox="0 0 24 24" className="size-[17px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M13 7V5.5A2.5 2.5 0 0 0 10.5 3h-5A2.5 2.5 0 0 0 3 5.5v13A2.5 2.5 0 0 0 5.5 21h5a2.5 2.5 0 0 0 2.5-2.5V17M9 12h12m-4-4 4 4-4 4" />
          </svg>
        </button>
      </header>

      <main className={`min-h-svh min-w-0 flex-1 bg-[#fafbfc] px-4 py-7 sm:px-6 lg:py-9 lg:transition-[padding] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)] lg:motion-reduce:transition-none ${collapsed ? 'lg:px-16' : 'lg:px-10'}`}>
        <div className="mx-auto max-w-[1120px]">
          <Outlet context={context} />
        </div>
      </main>

      <GenerateSheet
        preset={preset}
        onClose={() => setPreset(null)}
        onStarted={(id) => {
          setPreset(null)
          setRunning(true)
          void navigate(`/admin/runs/${id}`)
        }}
      />
      <AnimatePresence>
        {toast && (
          <motion.p role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2 }} className="fixed bottom-8 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 rounded-xl bg-[#191f28] px-5 py-3 text-[14px] font-medium whitespace-nowrap text-white">
            {toast.text}
            {toast.undo && <button type="button" onClick={() => toast.undo && runUndo(toast.undo)} className="-my-1 -mr-1.5 rounded-md px-1.5 py-1 text-[13px] text-[#b0b8c1] transition-colors hover:text-white">되돌리기</button>}
          </motion.p>
        )}
      </AnimatePresence>
    </ThemeRoot>
  )
}
