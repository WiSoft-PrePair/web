import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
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
  const navigate = useNavigate()
  const member = useMember()
  const { soon, toast } = useSoon()
  // 맨 위에서는 헤더가 바탕과 하나로 보이고, 내리면 반투명 바탕 + 아래 구분선으로 본문과 갈라진다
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
        className={`fixed inset-x-0 top-0 z-10 border-b transition-colors duration-200 ${scrolled ? 'border-line bg-ink/70 backdrop-blur-md' : 'border-transparent bg-ink'}`}
      >
        <div className={`flex h-[60px] items-center justify-between ${headerSpacing}`}>
          <Link to="/app" className="flex items-center gap-2 justify-self-start font-['Fredoka'] text-[21px] leading-6 font-semibold text-paper">
            <img src={logoMark} alt="" width={24} height={24} className="h-6 w-6" />
            PREPAIR
          </Link>
          {/* 오른쪽: 비로그인이면 로그인·회원가입 글자 링크만(튀지 않게 아이콘과 같은 회색), 로그인하면 알림(준비 중) · 내 메뉴 */}
          {!member ? (
            <nav aria-label="계정" className="flex items-center gap-5 text-[13px] leading-none font-medium text-sub">
              <Link to="/login?next=%2Fapp" className="transition-colors hover:text-paper">
                로그인
              </Link>
              <Link to="/signup" className="transition-colors hover:text-paper">
                회원가입
              </Link>
            </nav>
          ) : (
          <div className="-mr-1.5 flex items-center gap-3">
            <IconButton label="알림" onClick={() => soon('알림')}>
              {/* 종 */}
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M6 15V9.5a6 6 0 0 1 12 0V15l1.5 2h-15zM10 19a2 2 0 0 0 4 0" />
              </svg>
            </IconButton>
            <ProfileMenu onLogout={() => logout().then(() => navigate('/login', { replace: true }))} onWithdraw={() => soon('회원 탈퇴')} />
          </div>
          )}
        </div>
      </header>
      {toast}
    </>
  )
}

/** 헤더 오른쪽 아이콘 버튼: 바탕 없이 아이콘 색만 tint 70% → 올리면 진하게 (프로필 아이콘과 같은 방식) */
function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full text-tint/85 outline-none transition-colors hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40"
    >
      {children}
    </button>
  )
}

/** 오른쪽 위 사람 아이콘: 누르면 아래로 작은 메뉴(내 정보 · 마이페이지 · 로그아웃 · 회원 탈퇴). 바깥을 누르거나 Esc로 닫힌다 */
function ProfileMenu({ onLogout, onWithdraw }: { onLogout: () => void; onWithdraw: () => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const member = useMember()
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  // 항목은 왼쪽 정렬(위 닉네임과 같은 줄). 올리면 바탕은 그대로, 글자만 진해진다
  const row = 'block w-full px-4 py-2.5 text-left text-[13px] font-medium text-sub transition-colors hover:text-paper'

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label="내 메뉴"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        // 바탕 없이 아이콘 색만 진해진다: 평소 tint 70%(mute는 너무 옅고 soft는 paper와 너무 가까워 hover 차이가 안 보였다) → 올리거나 열면 진하게(paper). 키보드 이동 때만 포커스 테두리
        className={`grid h-9 w-9 place-items-center rounded-full outline-none transition-colors hover:text-paper focus-visible:ring-2 focus-visible:ring-toss/40 ${open ? 'text-paper' : 'text-tint/85'}`}
      >
        {/* 종 아이콘보다 그림이 작아 보여 24px로 살짝 키움. 선 굵기는 종과 같게 보이도록 1.65 */}
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5 19.5c1.2-3.4 3.9-5 7-5s5.8 1.6 7 5" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-card shadow-[0_12px_32px_-12px_rgba(16,24,40,0.25)]"
          >
            {/* 로그인할 때 받은 닉네임 · 이메일 (카카오 로그인은 이메일을 /api/auth/me로 채운다) */}
            <div className="border-b border-line px-4 pt-3.5 pb-3">
              <p className="truncate text-[15px] font-semibold text-paper">{member?.nickname ?? '회원'}</p>
              {member?.email && <p className="mt-1 truncate text-[13px] text-mute">{member.email}</p>}
            </div>
            <div className="py-1">
              <Link role="menuitem" to="/app/me" onClick={() => setOpen(false)} className={row}>
                마이페이지
              </Link>
              <button role="menuitem" type="button" onClick={onLogout} className={row}>
                로그아웃
              </button>
              {/* 탈퇴는 아주 옅게, 올리면 글자만 빨갛게 (TODO: 탈퇴 확인 창 + member-service 탈퇴 API) */}
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false)
                  onWithdraw()
                }}
                className="block w-full px-4 py-2.5 text-left text-[12px] text-dim transition-colors hover:text-[#f04452]"
              >
                회원 탈퇴
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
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
