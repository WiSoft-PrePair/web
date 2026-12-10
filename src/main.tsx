import { MotionConfig } from 'motion/react'
import { type ComponentType, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import RequireAuth from './components/RequireAuth'


/**
 * 첫 화면(랜딩)만 바로 싣고, 나머지 화면은 들어갈 때 따로 받는다(라우트별 코드 분할).
 * 라우터가 다음 화면 코드를 다 받은 뒤 넘어가므로 빈 화면이 깜빡이지 않는다.
 */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })

const router = createBrowserRouter([
  { path: '/', lazy: page(() => import('./pages/Landing')) },
  { path: '/login', lazy: page(() => import('./pages/Login')) },
  { path: '/signup', lazy: page(() => import('./pages/Signup')) },
  { path: '/password-reset', lazy: page(() => import('./pages/ResetPassword')) },
  { path: '/auth/kakao/callback', lazy: page(() => import('./pages/KakaoCallback')) },
  { path: '/privacy', lazy: page(() => import('./pages/Policy')) },
  { path: '/terms', lazy: page(() => import('./pages/Policy')) },
  // 메인은 로그인 없이 볼 수 있다. 면접 화면 등 아래 화면은 누르면 로그인으로 보낸 뒤 돌아온다
  { path: '/app', lazy: page(() => import('./pages/ServiceHome')) },
  {
    element: <RequireAuth />,
    children: [
      {
        // 텍스트 면접: 사이드바(목록)는 그대로 두고 오른쪽만 바뀐다
        path: '/app/answer',
        lazy: page(() => import('./pages/AnswerList')),
        children: [
          { index: true, lazy: page(() => import('./pages/AnswerList').then((m) => ({ default: m.AnswerHome }))) },
          { path: ':id', lazy: page(() => import('./pages/TextAnswer')) },
        ],
      },
      { path: '/app/interview', element: <Navigate to="/app/interview/new" replace /> },
      { path: '/app/interview/new', lazy: page(() => import('./pages/InterviewStart')) },
      { path: '/app/interview/session', lazy: page(() => import('./pages/InterviewSetup')) },
      // mock: 화상 면접 결과(리포트) 구성 확인용. 서버 API 없이 가짜 데이터
      { path: '/app/interview/report', lazy: page(() => import('./pages/InterviewReport')) },
      { path: '/app/me', lazy: page(() => import('./pages/MyPage')) },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
    </MotionConfig>
  </StrictMode>,
)
