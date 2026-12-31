import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import logoMark from '../assets/brand/logo-mark.webp'
import { logout, useMember } from '../lib/api'

/** 로그인 후 화면 공통 틀: 고정 헤더 + 가운데 본문 */
/** 로그인 후 화면의 가장 바깥: 라이트 화면(data-theme="light")으로 고정한다 */
export function ThemeRoot({ className = '', children }: { className?: string; children: ReactNode }) {
  // 스크롤 끝에서 튕길 때 보이는 바깥 배경도 흰색으로
  useEffect(() => {
    const html = document.documentElement
    html.style.backgroundColor = '#ffffff'
    return () => {
      html.style.backgroundColor = ''
    }
  }, [])
  return (
    <div data-theme="light" className={`overflow-x-clip bg-ink ${className}`}>
      {children}
    </div>
  )
}

export function AppShell({ children, wide = false, header = 'centered' }: { children: ReactNode; wide?: boolean; header?: 'centered' | 'inset' }) {
  return (
    <ThemeRoot className="min-h-svh text-soft [--side:var(--gutter)] lg:[--side:clamp(40px,6.25vw,120px)]">
      <AppHeader layout={header} />
      <Panel>
        <main className={`mx-auto px-[var(--side)] pt-24 pb-12 xl:pt-28 in-data-[theme=light]:pt-12 xl:in-data-[theme=light]:pt-14 ${wide ? 'max-w-[1680px]' : 'max-w-[960px]'}`}>{children}</main>
      </Panel>
    </ThemeRoot>
  )
}

/** 본문 판: 라이트에서는 헤더 아래 둥근 큰 판(index.css .app-panel), 다크에서는 아무 효과 없음 */
export function Panel({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`app-panel ${className}`}>{children}</div>
}

/** 준비 중 안내: soon(이름)을 부르면 화면 아래 가운데에 잠깐 떴다 사라진다. toast는 화면 어딘가에 한 번 렌더한다 */
// eslint-disable-next-line react-refresh/only-export-components
export function useSoon() {
  const [notice, setNotice] = useState('')
  const timer = useRef(0)
  const soon = (label: string) => {
    window.clearTimeout(timer.current)
    setNotice(`${label}, 준비 중이에요`)
    timer.current = window.setTimeout(() => setNotice(''), 1800)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // 헤더의 흐림 효과 안에 두면 위치가 헤더 기준이 되어, 호출한 쪽이 헤더 밖에 렌더한다
  const toast = (
    <AnimatePresence>
      {notice && (
        <motion.p
          role="status"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-full border border-line bg-card px-4 py-2 text-[13px] text-paper shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35)]"
        >
          {notice}
        </motion.p>
      )}
    </AnimatePresence>
  )
  return { soon, toast }
}

export function AppHeader({ layout = 'centered' }: { layout?: 'centered' | 'inset' }) {
  const headerSpacing = {
    centered: 'mx-auto max-w-[1680px] px-[var(--side)]',
    inset: 'pl-[calc(var(--gutter)+16px)] pr-[calc(var(--gutter)+12px)] lg:pl-14 lg:pr-[68px]',
  }[layout]
  const { pathname } = useLocation()
  const member = useMember()
  // 불투명한 헤더 바탕을 유지하고, 스크롤하면 아래 구분선만 표시한다.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  // 프로필 아이콘과 같은 방식: 바탕 없이 글자만 중간 회색(mute) → 올리면 진하게(paper). 키보드 이동 때만 포커스 테두리

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 ${pathname === '/' ? 'z-50' : 'z-10'} border-b bg-ink transition-colors duration-200 ${scrolled ? 'border-line' : 'border-transparent'}`}
      >
        <div className={`grid h-[100px] grid-cols-[1fr_auto] items-start sm:h-[60px] sm:grid-cols-[auto_1fr_auto] sm:items-center ${headerSpacing}`}>
          <Link to="/" className="col-start-1 row-start-1 flex h-[60px] items-center gap-2 justify-self-start font-['Fredoka'] text-[21px] leading-6 font-semibold text-paper">
            <img src={logoMark} alt="" width={24} height={24} className="h-6 w-6" />
            PREPAIR
          </Link>
          {member && <nav aria-label="서비스 메뉴" className="col-span-2 row-start-2 flex h-10 items-center justify-self-end gap-7 font-sans text-[13px] leading-5 font-medium tracking-[-0.01em] sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:h-[60px]">
            {[
              { to: '/app/answer', prefix: '/app/answer', label: '텍스트 면접' },
              { to: '/app/interview/new', prefix: '/app/interview', label: '화상 면접' },
            ].map(({ to, prefix, label }) => {
              const active = pathname.startsWith(prefix)
              return (
                <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`flex h-full items-center whitespace-nowrap rounded-sm outline-none transition-colors hover:text-[#252d38] focus-visible:ring-2 focus-visible:ring-toss/40 ${active ? 'text-[#252d38]' : 'text-[#606b79]'}`}>
                  {label}
                </Link>
              )
            })}
            <AccountMenu />
          </nav>}
          {!member && <div className="col-start-2 row-start-1 flex h-[60px] items-center justify-self-end sm:col-start-3 sm:ml-7">
            <nav aria-label="계정" className="flex items-center gap-5 font-sans text-[13px] leading-5 font-medium tracking-[-0.01em] text-[#606b79]">
              <Link to="/login" className="whitespace-nowrap transition-colors hover:text-[#252d38]">
                로그인
              </Link>
              <Link to="/signup" className="whitespace-nowrap transition-colors hover:text-[#252d38]">
                회원가입
              </Link>
            </nav>
          </div>}
        </div>
      </header>
    </>
  )
}

/** 텍스트 헤더에서 기존 계정 메뉴 흐름을 유지한다. */
function AccountMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const member = useMember()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { soon, toast } = useSoon()
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const row = 'block w-full px-4 py-2.5 text-left text-[13px] font-medium text-sub transition-colors hover:text-paper'
  return <>
    <div ref={box} className="relative flex h-full items-center">
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)} className={`flex h-full items-center gap-1 whitespace-nowrap rounded-sm outline-none transition-colors hover:text-[#252d38] focus-visible:ring-2 focus-visible:ring-toss/40 ${open || pathname.startsWith('/app/me') ? 'text-[#252d38]' : 'text-[#606b79]'}`}>
        내 정보
        <motion.svg animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.15 }} viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></motion.svg>
      </button>
      <AnimatePresence>
        {open && <motion.div role="menu" aria-label="계정" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="absolute top-full right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-card shadow-[0_12px_32px_-12px_rgba(16,24,40,0.25)]">
          <div className="border-b border-line px-4 pt-3.5 pb-3">
            <p className="truncate text-[15px] font-semibold text-paper">{member?.nickname ?? '회원'}</p>
            {member?.email && <p className="mt-1 truncate text-[13px] font-normal text-mute">{member.email}</p>}
          </div>
          <div className="py-1">
            <Link role="menuitem" to="/app/me" onClick={() => setOpen(false)} className={row}>마이페이지</Link>
            <button role="menuitem" type="button" onClick={() => { setOpen(false); void logout().then(() => navigate('/login', { replace: true })) }} className={row}>로그아웃</button>
            <button role="menuitem" type="button" onClick={() => { setOpen(false); soon('회원 탈퇴') }} className="block w-full px-4 py-2.5 text-left text-[12px] font-normal text-dim transition-colors hover:text-[#f04452]">회원 탈퇴</button>
          </div>
        </motion.div>}
      </AnimatePresence>
    </div>
    {toast}
  </>
}

/** 각 페이지 상단 제목 줄 */
export function PageTitle({ title, desc, right }: { title: string; desc?: string; right?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h1 className="text-[24px] font-semibold tracking-tight text-paper">{title}</h1>
        {desc && <p className="mt-1.5 text-[14px] text-mute">{desc}</p>}
      </div>
      {right}
    </div>
  )
}
