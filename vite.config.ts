import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    port: 7400,
    strictPort: true,
    // 개발 중에는 /api 를 게이트웨이(7100)로 넘긴다: 회원·면접 모두 게이트웨이를 거친다 (같은 출처로 보여서 CORS 설정이 필요 없다)
    proxy: {
      // 관리자 로그인이 생기기 전까지만: 관리자 API는 키를 붙여 interview-service(7300)로 바로 보낸다. 키는 .env.local의 X_ADMIN_KEY
      '/api/interviews/admin': {
        target: 'http://localhost:7300',
        headers: { 'X-Admin-Key': loadEnv(mode, '.', 'X_ADMIN_KEY').X_ADMIN_KEY ?? '' },
      },
      '/api': 'http://localhost:7100',
    },
  },
}))
