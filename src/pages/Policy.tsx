import { Link, useLocation } from 'react-router'
import { ThemeRoot } from '../components/AppShell'

/** 개인정보처리방침(/privacy) · 이용약관(/terms) 자리. 문서 본문은 아직 없다. 로그인 없이 볼 수 있다 */
export default function Policy() {
  const title = useLocation().pathname === '/privacy' ? '개인정보처리방침' : '이용약관'
  return (
    <ThemeRoot className="grid min-h-svh place-items-center px-[var(--gutter)] text-center">
      <main>
        <h1 className="text-[22px] font-bold text-paper">{title}</h1>
        <p className="mt-3 text-[14px] text-mute">문서를 준비하고 있어요.</p>
        <Link to="/" className="mt-8 inline-block text-[13px] text-mute transition-colors hover:text-paper">
          홈으로
        </Link>
      </main>
    </ThemeRoot>
  )
}
