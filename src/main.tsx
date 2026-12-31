import { MotionConfig } from 'motion/react'
import { type ComponentType, StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import './index.css'
import RequireAuth from './components/RequireAuth'


/**
 * 첫 화면(랜딩)만 바로 싣고, 나머지 화면은 들어갈 때 따로 받는다(라우트별 코드 분할).
 * 라우터가 다음 화면 코드를 다 받은 뒤 넘어가므로 빈 화면이 깜빡이지 않는다.
 */
const page = (load: () => Promise<{ default: ComponentType }>, title?: string) => async () => {
  const { default: Page } = await load()
  // 01. 제목이 지정된 화면에서만 갱신 | 텍스트 면접 하위 화면은 부모의 제목을 유지한다
  if (!title) return { Component: Page }

  return {
    Component: function TitledPage() {
      useEffect(() => {
        document.title = title
      }, [])
      return <Page />
    },
  }
}

/**
 * 관리자 화면: 아직 예시 데이터로 동작하고 관리자 권한도 없어 개발 서버에서만 연다.
 * 서버 API와 권한이 생기면 권한 확인을 붙이고 이 조건을 뺀다.
 */
const adminRoutes = import.meta.env.DEV
  ? [
      {
        path: '/admin',
        lazy: page(() => import('./pages/admin/AdminLayout'), '관리자 | PrePair'),
        children: [
          { index: true, lazy: page(() => import('./pages/admin/AdminStock')) },
          { path: 'members', lazy: page(() => import('./pages/admin/AdminMembers')) },
          { path: 'questions', lazy: page(() => import('./pages/admin/AdminQuestions')) },
          { path: 'runs', lazy: page(() => import('./pages/admin/AdminRuns')) },
          { path: 'runs/:id', lazy: page(() => import('./pages/admin/AdminRun')) },
          { path: 'video-sets', lazy: page(() => import('./pages/admin/AdminVideoSets')) },
        ],
      },
    ]
  : []

const router = createBrowserRouter([
  { path: '/', lazy: page(() => import('./pages/Landing'), 'PrePair | AI 모의면접') },
  { path: '/login', lazy: page(() => import('./pages/Login'), '로그인 | PrePair') },
  { path: '/signup', lazy: page(() => import('./pages/Signup'), '회원가입 | PrePair') },
  { path: '/password-reset', lazy: page(() => import('./pages/ResetPassword'), '비밀번호 재설정 | PrePair') },
  { path: '/auth/kakao/callback', lazy: page(() => import('./pages/KakaoCallback'), '카카오 로그인 | PrePair') },
  { path: '/privacy', lazy: page(() => import('./pages/Policy'), '개인정보 처리방침 | PrePair') },
  { path: '/terms', lazy: page(() => import('./pages/Policy'), '이용약관 | PrePair') },
  { path: '/app', element: <Navigate to="/" replace /> },
  {
    element: <RequireAuth />,
    children: [
      {
        // 텍스트 면접: 사이드바(목록)는 그대로 두고 오른쪽만 바뀐다
        path: '/app/answer',
        lazy: page(() => import('./pages/AnswerList'), '텍스트 면접 | PrePair'),
        children: [
          { index: true, lazy: page(() => import('./pages/AnswerList').then((m) => ({ default: m.AnswerHome }))) },
          { path: ':id', lazy: page(() => import('./pages/TextAnswer')) },
        ],
      },
      { path: '/app/interview', element: <Navigate to="/app/interview/new" replace /> },
      { path: '/app/interview/new', lazy: page(() => import('./pages/InterviewStart'), '화상 면접 | PrePair') },
      { path: '/app/interview/session', lazy: page(() => import('./pages/InterviewSetup'), '화상 면접 | PrePair') },
      { path: '/app/interview/report', lazy: page(() => import('./pages/InterviewReport'), '면접 리포트 | PrePair') },
      { path: '/app/me', lazy: page(() => import('./pages/MyPage'), '마이페이지 | PrePair') },
    ],
  },
  ...adminRoutes,
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RouterProvider router={router} />
    </MotionConfig>
  </StrictMode>,
)
