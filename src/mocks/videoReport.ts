// 개발용 리포트 화면 점검 데이터. /app/interview/report?mock 으로 열면 API 대신 이 데이터를 쓴다(개발 모드에서만).
// 서버 응답 규칙을 따른다: 말버릇 최대 4개, 시선 9칸, 목록은 리포트 상태가 NONE이 아닌 면접만.
import type { VideoReport, VideoSessionItem } from '../lib/videoApi'

/** 말 속도 점: 평균 주변을 흔들리게 만든다 */
const pacePoints = (average: number, count: number, swing: number) =>
  Array.from({ length: count }, (_, i) => Math.round(average + swing * Math.sin(i / 3) + (swing / 3) * Math.cos(i * 1.7)))

const answer = (seq: number, question: string, transcript: string | null, improvedAnswer: string | null, status: VideoReport['answers'][number]['status'] = 'DONE') => ({ status, seq, question, transcript, improvedAnswer })

const QUESTIONS = [
  '간단하게 자기소개 부탁드립니다.',
  '최근에 진행한 프로젝트에서 맡은 역할을 설명해 주세요.',
  '팀원과 의견이 갈렸을 때 어떻게 해결했나요?',
  '가장 어려웠던 기술적 문제는 무엇이었나요?',
  '마지막으로 하고 싶은 말이 있나요?',
]

const fullAnswers = QUESTIONS.map((question, i) => answer(i + 1, question, `${i + 1}번 질문에 대한 답변 스크립트예요. 경험을 중심으로 이야기했어요.`, `${i + 1}번 답변을 결론부터 말하고 근거를 하나 덧붙이면 더 좋아요.`))

/** 서버처럼 세트 질문을 모두 채운다. 답하지 않은 질문은 transcript·improvedAnswer가 null */
const withUnanswered = (answered: ReturnType<typeof answer>[]) =>
  QUESTIONS.map((question, i) => answered.find(item => item.seq === i + 1) ?? answer(i + 1, question, null, null, null))

/** 시선만 바꿔 볼 때 쓰는 기본 리포트 */
const SCENARIOS_BASE: VideoReport = {
  score: 75, duration: 300,
  pace: { average: 330, points: pacePoints(330, 60, 30), answerStarts: [0, 100, 200].map((start, i) => ({ seq: i + 1, start })) },
  gaze: [], fillers: [{ word: '음', count: 3 }], summary: '시선 색 단계를 확인하는 목업이에요.', answers: withUnanswered(fullAnswers.slice(0, 3)),
}

const SCENARIOS: { item: VideoSessionItem; report?: VideoReport }[] = [
  {
    item: { id: 'mock-no-delivery', setNo: 1, question: '전달력 전체 데이터 없음: 말 속도·시선·말버릇', assignedDate: '2026-12-16', reportStatus: 'DONE' },
    report: {
      score: 30, duration: 0, pace: null,
      gaze: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      fillers: [],
      summary: '음성과 시선 분석 결과가 모두 없는 상태의 UI 확인용 예시예요.',
      answers: withUnanswered(QUESTIONS.slice(0, 3).map((question, i) => answer(i + 1, question, '', null))),
    },
  },
  {
    item: { id: 'mock-normal', setNo: 1, question: '정상: 지표 모두 있음', assignedDate: '2026-12-14', reportStatus: 'DONE' },
    report: {
      score: 82, duration: 540,
      pace: { average: 320, points: pacePoints(320, 60, 30), answerStarts: [0, 95, 210, 330, 450].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2],
      fillers: [{ word: '음', count: 7 }, { word: '그', count: 4 }, { word: '약간', count: 2 }],
      summary: '질문 의도를 잘 파악하고 경험을 근거로 답했어요.',
      answers: fullAnswers,
    },
  },
  {
    item: { id: 'mock-silent-middle', setNo: 1, question: '일부 무음: 4번 답변', assignedDate: '2026-12-14', reportStatus: 'DONE' },
    report: {
      score: 65, duration: 159,
      pace: { average: 285, points: pacePoints(285, 33, 60), answerStarts: [0, 37, 112, 134, 134].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2],
      fillers: [{ word: '어', count: 16 }, { word: '좀', count: 2 }],
      summary: '네 번째 답변에서 말소리가 들리지 않았어요.',
      answers: fullAnswers.map(item => [4].includes(item.seq) ? { ...item, transcript: '', improvedAnswer: null } : item),
    },
  },
  {
    item: { id: 'mock-silent-edges', setNo: 1, question: '일부 무음: 처음·끝과 이어진 답변(1·4·5번)', assignedDate: '2026-12-14', reportStatus: 'DONE' },
    report: {
      score: 65, duration: 159,
      pace: { average: 285, points: pacePoints(285, 33, 60), answerStarts: [0, 0, 60, 159, 159].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2],
      fillers: [{ word: '어', count: 16 }, { word: '좀', count: 2 }],
      summary: '첫 번째와 마지막 두 답변에서 말소리가 들리지 않았어요.',
      answers: fullAnswers.map(item => [1, 4, 5].includes(item.seq) ? { ...item, transcript: '', improvedAnswer: null } : item),
    },
  },
  {
    item: { id: 'mock-fast', setNo: 2, question: '빠른 말 + 아래 시선 + 말버릇 많음', assignedDate: '2026-12-13', reportStatus: 'DONE' },
    report: {
      score: 58, duration: 300,
      pace: { average: 395, points: pacePoints(395, 60, 45), answerStarts: [0, 60, 130, 190, 250].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [3, 4, 2, 5, 18, 3, 12, 48, 5],
      fillers: [{ word: '그러니까', count: 24 }, { word: '어', count: 11 }, { word: '뭔가', count: 3 }],
      summary: '말이 빨라 핵심이 묻혔어요.',
      answers: fullAnswers,
    },
  },
  {
    item: { id: 'mock-calm-one', setNo: 3, question: '분석 완료 1개 + 분석 실패 1개 + 미제출 3개', assignedDate: '2026-12-12', reportStatus: 'DONE' },
    report: {
      score: 70, duration: 80,
      pace: { average: 262, points: pacePoints(262, 12, 15), answerStarts: [{ seq: 1, start: 0 }] },
      gaze: [0, 0, 0, 0, 100, 0, 0, 0, 0],
      fillers: [],
      summary: '두 번째 답변은 분석에 실패해 첫 번째 답변만 평가했어요.',
      answers: withUnanswered([fullAnswers[0], answer(2, QUESTIONS[1], null, null, 'FAILED')]),
    },
  },
  {
    item: { id: 'mock-no-audio', setNo: 1, question: '음성 없음: 말 속도·말버릇·스크립트 없음', assignedDate: '2026-12-11', reportStatus: 'DONE' },
    report: {
      score: 30, duration: 0, pace: null,
      gaze: [0, 0, 0, 0, 100, 0, 0, 0, 0],
      fillers: [],
      summary: '답변 음성을 확인할 수 없었어요.',
      answers: withUnanswered(QUESTIONS.slice(0, 3).map((question, i) => answer(i + 1, question, '', null))),
    },
  },
  {
    item: { id: 'mock-no-gaze', setNo: 2, question: '시선 없음: 9칸 모두 0', assignedDate: '2026-12-10', reportStatus: 'DONE' },
    report: {
      score: 65, duration: 240,
      pace: { average: 340, points: pacePoints(340, 40, 25), answerStarts: [0, 120].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      fillers: [{ word: '음', count: 1 }],
      summary: '영상에서 얼굴을 찾지 못했어요.',
      answers: withUnanswered(fullAnswers.slice(0, 2)),
    },
  },
  {
    item: { id: 'mock-long', setNo: 3, question: '긴 글: 총평·스크립트가 아주 긴 경우', assignedDate: '2026-12-09', reportStatus: 'DONE' },
    report: {
      score: 100, duration: 899,
      pace: { average: 365, points: pacePoints(365, 60, 60), answerStarts: [0, 180, 360, 540, 720].map((start, i) => ({ seq: i + 1, start })) },
      gaze: [11, 11, 11, 11, 12, 11, 11, 11, 11],
      fillers: [{ word: '아무튼간에요', count: 1 }, { word: '솔직히말해서', count: 1 }, { word: '음', count: 1 }],
      summary: '긴 총평이에요. '.repeat(40),
      answers: QUESTIONS.map((question, i) => answer(i + 1, question, '아주 긴 답변 스크립트예요. '.repeat(30), '아주 긴 개선 답변이에요. '.repeat(25))),
    },
  },
  ...([
    ['mock-gaze-tiers', '시선: 0% · 1~4% · 5~14% · 15~29% · 30~49% 섞임', [0, 4, 0, 9, 38, 16, 1, 26, 6]],
    ['mock-gaze-right', '시선: 오른쪽 50% 이상 + 15~29%', [0, 0, 18, 2, 27, 51, 0, 0, 2]],
    ['mock-gaze-spread', '시선: 고르게 흩어짐(5~22%)', [8, 12, 6, 14, 22, 10, 9, 11, 8]],
    ['mock-gaze-85', '시선: 정면 85%(80% 이상)', [1, 3, 1, 2, 85, 3, 1, 3, 1]],
    ['mock-gaze-63', '시선: 정면 63%(60~69%)', [2, 5, 2, 8, 63, 9, 3, 6, 2]],
  ] as const).map(([id, question, gaze], i) => ({
    item: { id, setNo: 1, question, assignedDate: `2026-11-${String(30 - i).padStart(2, '0')}`, reportStatus: 'DONE' as const },
    report: { ...SCENARIOS_BASE, gaze: [...gaze] },
  })),
  { item: { id: 'mock-filler-one', setNo: 2, question: '말버릇 1개', assignedDate: '2026-11-25', reportStatus: 'DONE' }, report: { ...SCENARIOS_BASE, gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2], fillers: [{ word: '음', count: 5 }] } },
  { item: { id: 'mock-filler-two', setNo: 2, question: '말버릇 2개', assignedDate: '2026-11-23', reportStatus: 'DONE' }, report: { ...SCENARIOS_BASE, gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2], fillers: [{ word: '음', count: 5 }, { word: '그러니까', count: 2 }] } },
  // 서버가 보내는 최대 개수(FILLER_LIMIT)
  { item: { id: 'mock-filler-four', setNo: 2, question: '말버릇 4개(최대)', assignedDate: '2026-11-24', reportStatus: 'DONE' }, report: { ...SCENARIOS_BASE, gaze: [2, 5, 1, 6, 72, 4, 3, 5, 2], fillers: [{ word: '음', count: 9 }, { word: '그', count: 6 }, { word: '약간', count: 4 }, { word: '이제', count: 2 }] } },
  { item: { id: 'mock-pending', setNo: 1, question: '분석 대기(PENDING)', assignedDate: '2026-12-08', reportStatus: 'PENDING' } },
  { item: { id: 'mock-generating', setNo: 2, question: '리포트 생성 중(GENERATING)', assignedDate: '2026-12-07', reportStatus: 'GENERATING' } },
  { item: { id: 'mock-failed', setNo: 3, question: '리포트 생성 실패(FAILED)', assignedDate: '2026-12-06', reportStatus: 'FAILED' } },
  { item: { id: 'mock-load-error', setNo: 1, question: '목록은 완료인데 리포트 조회 실패', assignedDate: '2026-12-05', reportStatus: 'DONE' } },
]

/** 면접 종료 실패 화면. /app/interview/report?mock=close-failed 로 연다 */
export const mockCloseFailure = { id: 'mock-close-failed', setNo: 1, assignedDate: '2026-12-17', question: '면접 종료 실패' }

export const mockSessions = () => Promise.resolve(SCENARIOS.map(scenario => scenario.item))

export const mockReport = (id: string) => {
  const report = SCENARIOS.find(scenario => scenario.item.id === id)?.report
  return report ? Promise.resolve(report) : Promise.reject(new Error('mock'))
}
