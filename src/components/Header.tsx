import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import logoMark from '../assets/brand/logo-mark.webp'

/** 랜딩 헤더: 메인(AppHeader)과 같은 높이·로고·여백·스크롤 배경. 오른쪽은 HOW IT WORKS(아래 소개로 이동) · START */
export default function Header() {
  // 맨 위에서는 바탕과 하나로 보이고, 내리면 반투명 바탕 + 아래 구분선 (메인 헤더와 같게)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200 ${scrolled ? 'border-line bg-ink/70 backdrop-blur-md' : 'border-transparent bg-ink'}`}
    >
      <div className="flex h-[60px] items-center justify-between pl-[calc(var(--gutter)+16px)] pr-[calc(var(--gutter)+12px)] lg:pl-14 lg:pr-[68px]">
        <Link to="/" aria-label="PREPAIR 홈" className="flex items-center gap-2 font-['Fredoka'] text-[21px] leading-6 font-semibold text-paper">
          <img src={logoMark} alt="" width={24} height={24} className="h-6 w-6" />
          PREPAIR
        </Link>
        <nav className="flex items-center gap-1 font-['Fredoka'] text-[14px] font-semibold tracking-[0.02em] text-soft xl:text-[15px]">
          <a href="#how" className="px-3 py-2 transition-colors hover:text-paper">
            HOW IT WORKS
          </a>
          <Link to="/app" className="ml-1 rounded-full bg-toss px-4 py-2 text-white transition-colors hover:bg-toss-hover">
            START
          </Link>
        </nav>
      </div>
    </header>
  )
}
