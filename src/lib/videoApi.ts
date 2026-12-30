import { reportAnswerStatus, type ReportAnswerStatus } from './reportAnswer'
import { ApiError, api } from './api'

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

/** 리포트 상태: PENDING·GENERATING 분석 중, DONE 완료, FAILED 실패 */
export type VideoReportStatus = 'PENDING' | 'GENERATING' | 'DONE' | 'FAILED'
/** 지난 화상 면접 목록 한 줄: 세트 번호 · 세트 첫 질문 · 날짜 · 리포트 상태 */
export type VideoSessionItem = { id: string; setNo: number; question: string; assignedDate: string; reportStatus: VideoReportStatus }

type SessionPageRaw = {
  contents: { id: string; set_no: number; question: string; assigned_date: string; report_status: VideoReportStatus }[]
  next_cursor: string | null
  has_next: boolean
}

/** 끝낸 면접 중 리포트 대상만 최신순. 하루 횟수 제한으로 목록이 짧아서, 태그별 개수를 세려고 모든 페이지를 받는다 */
export async function fetchVideoSessions(): Promise<VideoSessionItem[]> {
  const items: VideoSessionItem[] = []
  let cursor: string | null = null
  do {
    const query: string = cursor ? `?size=20&cursor=${encodeURIComponent(cursor)}` : '?size=20'
    const page: SessionPageRaw = await api<SessionPageRaw>(`${BASE}${query}`, { auth: true })
    items.push(...page.contents.map((s) => ({ id: s.id, setNo: s.set_no, question: s.question, assignedDate: s.assigned_date, reportStatus: s.report_status })))
    cursor = page.has_next ? page.next_cursor : null
  } while (cursor)
  return items
}

export type VideoReport = {
  score: number
  duration: number
  pace: { average: number; points: number[]; answerStarts: { seq: number; start: number }[] } | null
  gaze: number[] | null
  fillers: { word: string; count: number }[] | null
  summary: string
  /** 세트 질문 전체. 미제출은 status가 null */
  answers: { seq: number; question: string; status: ReportAnswerStatus; transcript: string | null; guide: string | null; improvedAnswer: string | null }[]
}

type ReportRaw = {
  score: number
  duration: number | null
  pace: { average: number; points: number[]; answer_starts: { seq: number; start: number }[] } | null
  gaze: number[] | null
  fillers: { word: string; count: number }[] | null
  summary: string
  answers: { seq: number; question: string; status?: ReportAnswerStatus; transcript: string | null; guide: string | null; improved_answer: string | null }[]
}

/** 완성된 리포트. 아직 분석 중이거나 실패면 409 VIDEO_REPORT_NOT_READY */
export async function fetchVideoReport(sessionId: string): Promise<VideoReport> {
  const r = await api<ReportRaw>(`${BASE}/${sessionId}/report`, { auth: true })
  return {
    score: r.score,
    duration: r.duration ?? 0,
    pace: r.pace && { average: r.pace.average, points: r.pace.points, answerStarts: r.pace.answer_starts },
    gaze: r.gaze,
    fillers: r.fillers,
    summary: r.summary,
    answers: r.answers.map((a) => ({ seq: a.seq, question: a.question, status: reportAnswerStatus(a), transcript: a.transcript, guide: a.guide, improvedAnswer: a.improved_answer })),
  }
}

/** 답변 파일 업로드 주소(브라우저가 S3에 직접 PUT, 10분 유효). 진행 중인 본인 면접만 */
export async function issueUploadUrls(sessionId: string, seq: number, audioType: string, videoType: string) {
  const r = await api<{ audio_url: string; video_url: string }>(`${BASE}/${sessionId}/answers/${seq}/upload-url`, { method: 'POST', body: { audio_type: audioType, video_type: videoType }, auth: true })
  return { audioUrl: r.audio_url, videoUrl: r.video_url }
}

/** 서명 주소로 파일을 올린다. Content-Type이 서명할 때 형식과 같아야 S3가 받는다 */
export async function uploadFile(url: string, blob: Blob, type: string) {
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': type }, body: blob }).catch(() => null)
  if (!res?.ok) throw new ApiError(res?.status ?? 0, 'UPLOAD_FAILED', '답변 파일을 올리지 못했어요. 다시 시도해 주세요.')
}

/** 답변 제출: 음성·영상을 모두 올린 뒤에 부른다. 서버가 STT·질의응답 평가를 비동기로 시작한다 */
export const submitVideoAnswer = (sessionId: string, seq: number) =>
  api<{ answer_id: string; seq: number; status: string }>(`${BASE}/${sessionId}/answers/${seq}`, { method: 'POST', auth: true })

/** 면접 종료: 제출한 답변이 있으면 리포트 생성을 기다리는 상태가 된다. 이미 끝난 면접이어도 그대로 성공 */
export const closeVideoInterview = (sessionId: string) =>
  api<{ session_id: string; session_status: string; report_status: string }>(`${BASE}/${sessionId}/close`, { method: 'POST', auth: true })
