import { api } from './api'

/** interview-service 화상 면접 API (응답 JSON은 snake_case). 로그인 필요 (게이트웨이가 토큰을 읽어 X-User-Id를 붙인다) */
const BASE = '/api/interviews/videos'

/** 화상 면접 질문 하나: 순서 · 문장 · 미리 만든 음성(mp3) 주소 */
export type VideoQuestion = { seq: number; question: string; audioUrl: string }
export type VideoSession = { sessionId: string; questions: VideoQuestion[] }

type StartRaw = { session_id: string; questions: { seq: number; question: string; audio_url: string }[] }

/** 면접 시작: 세트(1 기본 · 2 프로젝트 · 3 AI)를 골라 질문 5개를 받는다. 부를 때 하루 횟수 1회 차감 (409 VIDEO_DAILY_LIMIT_EXCEEDED) */
export async function startVideoInterview(setNo: number): Promise<VideoSession> {
  const r = await api<StartRaw>(BASE, { method: 'POST', body: { set_no: setNo }, auth: true })
  return {
    sessionId: r.session_id,
    questions: [...r.questions].sort((a, b) => a.seq - b.seq).map((q) => ({ seq: q.seq, question: q.question, audioUrl: q.audio_url })),
  }
}

/** 오늘 남은 화상 면접 횟수 (KST 0시에 초기화) */
export const fetchVideoQuota = () => api<{ used: number; limit: number; remaining: number }>(`${BASE}/quota`, { auth: true })
