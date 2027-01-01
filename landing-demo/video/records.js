// 화상 면접 시연용 가상 데이터. 서버·카메라·마이크를 쓰지 않는다.
export class ApiError extends Error {}
const member = { memberId: 'sample', nickname: '우민' }
export const useMember = () => member
export const logout = async () => {}
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format()
const questions = [
  "지금까지 진행한 프로젝트 중 하나를 골라, 어떤 구조로 만들었는지 설명해 주세요.",
  "그 구조로 설계했을 때, 가장 중요하게 고려한 점은 무엇인가요?",
  "서비스 규모가 커진다면, 지금 구조에서 가장 먼저 한계가 올 부분은 어디인가요? 그 부분은 어떻게 개선할 수 있을까요?",
  "개발하면서 처음 예상과 달랐던 부분이 있었나요? 그때 어떻게 대응했는지 말씀해 주세요.",
  "이 프로젝트를 다시 만든다면 가장 먼저 바꾸고 싶은 부분은 무엇인가요?"
]
let done = false
export const resetDemo = () => { done = false }
export const finishReport = () => { done = true }
export const startVideoInterview = async () => ({ sessionId: 'demo', questions: questions.map((question, i) => ({ seq: i + 1, question, audioUrl: 'demo-' + (i + 1) })) })
export const fetchVideoQuota = async () => ({ used: 1, limit: 3, remaining: 2 })
export const issueUploadUrls = async () => ({ audioUrl: '', videoUrl: '' })
export const uploadFile = () => new Promise(r => setTimeout(r, 0))
export const submitVideoAnswer = async () => ({})
export const closeVideoInterview = async () => ({})
export const rememberClose = () => {}
export const forgetClose = () => {}
export const readPendingCloses = () => []
export const confirmClose = async () => 'PENDING'
const file = { blob: null, type: 'video/webm' }
export const startAnswerRecording = () => ({ stop: async () => ({ audio: file, video: file }), cancel() {} })
// 지난 면접 기록 | 질문은 세트의 첫 질문이라 같은 세트끼리 같다
const first = { 1: "간단하게 자기소개 부탁드립니다.", 2: questions[0], 3: "개발할 때 AI를 어떻게 활용하고 있나요?" }
const ago = days => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(Date.now() - days * 864e5)
const past = [[3, 1], [1, 3], [2, 4], [3, 7], [2, 9], [1, 11], [2, 14]].map(([setNo, days], i) => ({ id: 'past' + i, setNo, question: first[setNo], assignedDate: ago(days), reportStatus: 'DONE' }))
export const fetchVideoSessions = async () => globalThis.demoStart ? past : [{ id: 'demo', setNo: 2, question: questions[0], assignedDate: today, reportStatus: done ? 'DONE' : 'GENERATING' }, ...past]
// 실제 프롬프트 규칙을 따른다 | 개선 방향 1~2문장, 개선 답변 3~5문장, 말하지 않은 경험은 넣지 않는다
const reviews = [
  { transcript: '중고 거래 서비스를 만들었습니다. 네 명이 함께했고, 저는 상품 목록과 검색 API를 맡았습니다. 전체 구조는 React로 만든 웹 화면과 Spring Boot 서버, 그리고 MySQL로 되어 있습니다. 상품 목록은 조회가 많아서 Redis를 앞에 두었고, 데이터가 없을 때만 MySQL을 조회하도록 만들었습니다. 상품 이미지는 용량이 커서 S3에 올리고, 데이터베이스에는 주소만 저장했습니다. 이렇게 바꾸고 나서 상품 목록의 응답 시간이 820ms에서 210ms로 줄었습니다.',
    guide: '요청이 지나가는 순서대로 설명해 전체 구조가 한눈에 그려지고, 개선 결과를 숫자로 비교한 점도 설득력이 있어요. 다만 본인의 역할과 성과가 떨어져 있으니, 맡은 일과 결과를 맨 앞에 두고 Redis와 S3를 사용한 이유를 차례로 이어 말해 보세요.',
    improvedAnswer: '저는 네 명이 함께 만든 중고 거래 서비스에서 상품 목록과 검색 API를 맡아, 목록의 응답 시간을 820ms에서 210ms로 줄였습니다. 서비스는 React 웹 화면과 Spring Boot 서버, MySQL로 구성했습니다. 상품 목록은 조회가 많은 기능이라 Redis를 먼저 확인하고, 데이터가 없을 때만 MySQL을 조회하도록 설계했습니다. 용량이 큰 상품 이미지는 S3에 올리고 데이터베이스에는 주소만 저장했습니다. 자주 조회하는 데이터와 용량이 큰 파일을 나눠 처리한 것이 이 구조의 핵심입니다.' },
  { transcript: '상품 목록의 응답 시간을 가장 중요하게 봤습니다. 목록을 한 번 열 때 쿼리가 21번 실행됐는데, 가격을 한꺼번에 조회하도록 바꿔서 2번으로 줄였습니다. 응답 시간도 820ms에서 210ms로 줄었습니다.',
    guide: '문제와 결과를 숫자로 비교해 개선 효과가 분명해요. 여러 항목 중 응답 시간을 먼저 고른 이유도 한 문장 덧붙여 보세요.',
    improvedAnswer: '가장 중요하게 본 것은 상품 목록의 응답 시간입니다. 목록은 사용자가 가장 먼저 만나는 화면이기 때문입니다. 목록을 열 때마다 21번 실행되던 쿼리를 가격을 한꺼번에 조회하는 방식으로 2번까지 줄였습니다. 그 결과 응답 시간이 820ms에서 210ms로 줄었습니다.' },
  { transcript: '데이터베이스가 가장 먼저 한계에 닿을 것 같습니다. 지금은 조회와 저장을 MySQL 한 대에서 모두 처리하고 있어서, 조회용 데이터베이스를 따로 두는 방법으로 개선하겠습니다.',
    guide: '한계가 올 지점과 이유를 정확히 짚었어요. 조회를 분리하면 생기는 데이터 지연을 어떻게 다룰지도 함께 말해 보세요.',
    improvedAnswer: '가장 먼저 한계가 올 부분은 데이터베이스입니다. 지금은 MySQL 한 대가 조회와 저장을 모두 처리하기 때문입니다. 먼저 조회용 데이터베이스를 분리해 부하를 나누겠습니다. 이때 데이터가 늦게 반영될 수 있으니, 결제처럼 정확해야 하는 조회는 원본 데이터베이스에서 처리하겠습니다.' },
  { transcript: '캐시를 적용하면 끝날 줄 알았는데, 판매자가 가격을 바꿔도 목록에는 이전 가격이 보였습니다. 처음에는 저장이 안 된 줄 알고 데이터베이스부터 확인했는데, 값은 제대로 바뀌어 있었습니다. 그래서 캐시에 남아 있던 예전 가격이 원인이라는 걸 알았습니다. 그 뒤로 상품 이름이나 이미지 주소처럼 잘 안 바뀌는 정보만 캐시에 남기고, 가격은 매번 새로 조회하도록 바꿨습니다. 수정한 뒤에는 가격을 여러 번 바꿔 보면서, 목록에도 바뀐 가격이 바로 보이는 것을 확인했습니다.',
    guide: '예상과 달랐던 상황에서 데이터베이스부터 확인하며 원인을 좁혀 간 과정이 구체적이라, 직접 해결한 경험이라는 점이 잘 전해져요. 다만 확인한 결과에서 답변이 끝나니, 이 일을 겪고 세운 본인만의 기준을 마지막에 한 문장으로 덧붙여 보세요.',
    improvedAnswer: '캐시를 적용한 뒤, 판매자가 가격을 바꿔도 목록에 이전 가격이 보이는 문제가 있었습니다. 데이터베이스의 값은 제대로 바뀌어 있어서, 캐시에 남은 예전 가격이 원인임을 확인했습니다. 그래서 상품 이름과 이미지 주소처럼 잘 바뀌지 않는 정보만 캐시에 남기고, 가격은 매번 새로 조회하도록 바꿨습니다. 수정한 뒤에는 가격을 여러 번 바꿔 보며 목록에 바로 반영되는 것을 확인했습니다. 이 일을 계기로 캐시를 적용하기 전에 데이터가 얼마나 자주 바뀌는지부터 확인하고 있습니다.' },
  { transcript: '부하 테스트를 처음부터 준비하고 싶습니다. 이번에는 목록이 느려진 뒤에야 원인을 찾기 시작해서 시간이 오래 걸렸습니다. 다음에는 기능을 만들 때마다 응답 시간을 함께 확인하겠습니다.',
    guide: '아쉬웠던 점을 솔직하게 말하고 다음 행동까지 제시했어요. 어느 정도면 느리다고 판단할지 기준을 더하면 계획이 더 구체적으로 들려요.',
    improvedAnswer: '부하 테스트를 처음부터 준비하고 싶습니다. 이번에는 상품 목록이 느려진 뒤에야 원인을 찾기 시작해 시간이 오래 걸렸습니다. 다시 만든다면 목표 응답 시간을 먼저 정하고, 기능을 추가할 때마다 그 기준을 지키는지 확인하겠습니다.' },
]
const starts = [0, 52, 101, 158, 204]
const duration = 255
const points = Array.from({ length: 52 }, (_, k) => Math.round(296 + 20 * Math.sin(k * .53) + 11 * Math.cos(k * 1.6) + 60 * Math.exp(-(((k - 36) / 3) ** 2))))
export const fetchVideoReport = async () => ({
  score: 86, duration,
  summary: '프로젝트의 구조와 개선 과정을 순서대로 설명하고 결과를 숫자로 보여 줘서, 직접 고민하며 해결한 경험이 잘 드러나요. 특히 캐시를 적용한 뒤 생긴 가격 문제를 말할 때 원인과 대응이 자연스럽게 이어졌어요. 기술을 고른 이유를 먼저 말하고 결과로 마무리하면, 이어지는 질문에도 자신 있게 답할 수 있어요.',
  pace: { average: Math.round(points.reduce((a, b) => a + b) / points.length), points, answerStarts: starts.map((start, i) => ({ seq: i + 1, start })) },
  gaze: [2, 4, 1, 5, 76, 4, 1, 6, 1],
  fillers: [{ word: '음', count: 5 }, { word: '어', count: 3 }, { word: '그', count: 2 }],
  answers: questions.map((question, i) => ({ seq: i + 1, question, status: 'DONE', ...reviews[i] })),
})
