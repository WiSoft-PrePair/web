import { JOBS, type JobCode } from '../components/jobs'
import seed from '../data/adminQuestions.json'
import { type Tag, TAGS } from '../data/questions'
import type { AdminMember, AdminQuestion, AdminQuestionDetail, JobStock, QuestionPage, QuestionQuery, QuestionState, RunDetail, RunItem, RunStatus, RunSummary, RunTag, SimilarQuestion, VideoSet } from './adminApi'
import { QUESTION_PAGE_SIZE } from './adminApi'
import { type TagCode, tagName } from './questionMap'

/** 관리자 API 예시 구현: 로컬 질문 풀 180개를 메모리에 두고 흉내 낸다. 새로고침하면 처음으로 돌아간다 */
const wait = (ms = 250) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const copy = <T>(value: T): T => structuredClone(value)

const similarIds = new Map(seed.map((s) => [s.id, s.similar]))
let questions: AdminQuestion[] = seed.map((s) => ({
  id: s.id,
  job: 'BACKEND',
  tag: tagName(s.tag as TagCode),
  question: s.question,
  state: 'PUBLIC',
  source: 'AI',
  received: s.received,
  answered: s.answered,
  avgScore: s.avgScore,
  createdAt: s.createdAt,
  updatedAt: s.createdAt,
}))

const find = (id: string) => {
  const found = questions.find((q) => q.id === id)
  if (!found) throw new Error('질문을 찾을 수 없어요.')
  return found
}

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  await wait()
  const members: [string, JobCode, number][] = [
    ['하루코딩', 'BACKEND', 0], ['보리', 'AI_ML', 0], ['지우', 'FRONTEND', 0],
    ['한결', 'BACKEND', 1], ['모노', 'DEVOPS', 1], ['해솔', 'FULLSTACK', 1], ['재이', 'FRONTEND', 1],
    ['윤슬', 'SECURITY', 2], ['민트', 'BACKEND', 2],
    ['나무', 'AI_ML', 3], ['다온', 'FRONTEND', 3], ['파도', 'BACKEND', 3],
    ['소금', 'FULLSTACK', 5], ['라떼', 'BACKEND', 5],
    ['새벽', 'BACKEND', 6], ['초록', 'FRONTEND', 6], ['연우', 'FULLSTACK', 6],
    ['별빛', 'DEVOPS', 9], ['이든', 'BACKEND', 12], ['마루', 'FRONTEND', 15],
  ]
  const now = new Date()
  return members.map(([nickname, job, daysAgo], index) => {
    const created = new Date(now)
    created.setDate(now.getDate() - daysAgo)
    return { memberId: `member-${index + 1}`, nickname, job, createdAt: created.toISOString() }
  })
}

/* ───────── 질문 ───────── */

const SORTS: Record<QuestionQuery['sort'], (a: AdminQuestion, b: AdminQuestion) => number> = {
  recent: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  oldest: (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
}

/** 목록은 공개, 비공개, 검토 대기 순으로 묶고, 그 안에서 생성일로 정렬한다 */
const STATE_ORDER: QuestionState[] = ['PUBLIC', 'HIDDEN', 'PENDING']

export async function fetchAdminQuestions({ job, tag, state, sort, keyword, page }: QuestionQuery): Promise<QuestionPage> {
  await wait()
  const word = keyword.trim().toLowerCase()
  const matched = questions.filter((q) => (!job || q.job === job) && (!state || q.state === state) && q.question.toLowerCase().includes(word))
  const tagCounts = Object.fromEntries(TAGS.map((t) => [t, matched.filter((q) => q.tag === t).length])) as Record<Tag, number>
  const rows = matched.filter((q) => !tag || q.tag === tag).sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || SORTS[sort](a, b))
  return copy({ items: rows.slice((page - 1) * QUESTION_PAGE_SIZE, page * QUESTION_PAGE_SIZE), total: rows.length, tagCounts })
}

export async function fetchAdminQuestion(id: string): Promise<AdminQuestionDetail> {
  await wait(150)
  const similar = (similarIds.get(id) ?? []).map((s) => ({ id: s.id, question: find(s.id).question, similarity: s.similarity }))
  return copy({ ...find(id), similar })
}

const assertUnique = (job: JobCode, text: string, exceptId?: string) => {
  if (questions.some((q) => q.job === job && q.question === text && q.id !== exceptId)) throw new Error('같은 질문이 이미 있어요.')
}

const add = (job: JobCode, tag: Tag, question: string, source: AdminQuestion['source'], now = new Date().toISOString()) => {
  const created: AdminQuestion = { id: crypto.randomUUID(), job, tag, question, state: source === 'AI' ? 'PENDING' : 'PUBLIC', source, received: 0, answered: 0, avgScore: null, createdAt: now, updatedAt: now }
  questions = [created, ...questions]
  return created
}

export async function createQuestion(job: JobCode, tag: Tag, text: string): Promise<AdminQuestion> {
  await wait()
  assertUnique(job, text)
  return copy(add(job, tag, text, 'MANUAL'))
}

export async function updateQuestion(id: string, text: string): Promise<void> {
  await wait()
  assertUnique(find(id).job, text, id)
  Object.assign(find(id), { question: text, updatedAt: new Date().toISOString() })
}

export async function setQuestionsState(ids: string[], state: QuestionState): Promise<void> {
  await wait()
  for (const id of ids) Object.assign(find(id), { state })
}

export async function fetchStock(): Promise<JobStock[]> {
  await wait()
  return JOBS.map(({ code }) => {
    const count = (tag: Tag, state: QuestionState) => questions.filter((q) => q.job === code && q.tag === tag && q.state === state).length
    return { job: code, tags: Object.fromEntries(TAGS.map((t) => [t, { PENDING: count(t, 'PENDING'), PUBLIC: count(t, 'PUBLIC'), HIDDEN: count(t, 'HIDDEN') }])) as JobStock['tags'] }
  })
}

/* ───────── AI 생성 ───────── */

const TOPICS: Record<Tag, string[]> = {
  '기술 이해': ['트랜잭션', '인덱스', '캐시', '비동기 처리', '로드 밸런싱', '컨테이너', '프로세스와 스레드', 'HTTPS', 'REST API', '의존성 주입', '메시지 큐', '세션과 토큰', '가비지 컬렉션'],
  '문제 해결': ['갑자기 느려진 화면', '배포 직후 늘어난 오류', '간헐적으로 실패하는 테스트', '중복으로 저장된 데이터', '재현되지 않는 버그', '메모리 사용량 증가', '외부 서비스 장애', '환경마다 다른 동작', '누락된 로그', '몰리는 요청', '잘못 수정된 데이터', '오래 걸리는 빌드', '충돌하는 라이브러리 버전'],
  협업: ['코드 리뷰', '일정 조율', '역할 분담', '기술 선택', '요구사항 변경', '문서 정리', '새 팀원의 적응', '회의 진행', '다른 직무와의 소통', '의견 충돌', '작업 인수인계', '피드백 전달', '회고'],
  'AI 활용': ['코드 작성', '코드 리뷰', '테스트 작성', '오류 분석', '새 기술 학습', '문서 작성', '리팩터링', '설계 검토', '자료 조사', '데이터 분석', '쿼리 작성', '커밋 정리', '반복 작업 자동화'],
}
const TEMPLATES: Record<Tag, ((topic: string) => string)[]> = {
  '기술 이해': [
    (t) => `${t}의 핵심 개념을 설명하고, 프로젝트에서 언제 필요한지 말해 주세요.`,
    (t) => `${t}의 장점과 단점을 하나씩 들고, 단점을 줄이는 방법을 설명해 주세요.`,
    (t) => `${t}의 동작 과정을 순서대로 설명해 주세요. 그중 가장 주의할 단계는 어디인가요?`,
    (t) => `${t}의 필요성을 처음 배우는 동료에게 예시를 들어 설명해 주세요.`,
  ],
  '문제 해결': [
    (t) => `${t} 문제를 겪는다면 무엇부터 확인하겠습니까? 그 순서로 확인하는 이유도 말해 주세요.`,
    (t) => `${t} 문제의 원인을 좁혀 간 경험이 있나요? 어떤 단서로 판단했나요?`,
    (t) => `${t} 문제를 급히 막는 방법과 근본적으로 고치는 방법을 나눠 설명해 주세요.`,
    (t) => `${t} 문제의 재발을 막으려면 무엇을 남기고 무엇을 바꾸겠습니까?`,
  ],
  협업: [
    (t) => `${t} 과정에서 어려웠던 경험을 말해 주세요. 상대와 무엇을 먼저 맞췄나요?`,
    (t) => `${t} 방식을 팀에 제안한 경험이 있나요? 팀원의 동의를 어떻게 얻었나요?`,
    (t) => `${t} 상황에서 본인이 맡은 역할과 그 결과를 설명해 주세요.`,
    (t) => `${t} 경험에서 다시 한다면 다르게 하고 싶은 점은 무엇인가요?`,
  ],
  'AI 활용': [
    (t) => `${t}에 AI 도구를 사용한 경험을 말해 주세요. 결과가 맞는지 어떻게 확인했나요?`,
    (t) => `${t}에서 AI에게 맡길 부분과 직접 할 부분을 어떤 기준으로 나누겠습니까?`,
    (t) => `${t}에 AI를 쓸 때 가장 주의할 점은 무엇인가요?`,
    (t) => `${t}에서 AI의 답이 틀렸던 경험이 있나요? 어떻게 알아챘나요?`,
  ],
}
// 같은 문형이 이어지지 않게 주제마다 문형을 돌려 쓴다
const draftQuestions = (tag: Tag) => TEMPLATES[tag].flatMap((_, shift) => TOPICS[tag].map((topic, i) => TEMPLATES[tag][(i + shift) % TEMPLATES[tag].length](topic)))

const toItem = (q: AdminQuestion): RunItem => ({ tag: q.tag, question: q.question, questionId: q.id, state: q.state, closest: null })
const savedItems = (tag: Tag): RunItem[] => questions.filter((q) => q.job === 'BACKEND' && q.tag === tag).map(toItem)
const doneTag = (tag: Tag, saved: number, duplicated = 0): RunTag => ({ tag, step: 'DONE', generated: saved + duplicated, duplicated, saved })
const duplicateOf = (keyword: string, question: string, similarity: number): RunItem => {
  const origin = questions.find((q) => q.tag === 'AI 활용' && q.question.includes(keyword))
  const closest: SimilarQuestion | null = origin ? { id: origin.id, question: origin.question, similarity } : null
  return { tag: 'AI 활용', question, questionId: null, state: null, closest }
}

// 검토 화면을 바로 볼 수 있게, 아직 검토하지 않은 기록을 하나 둔다
const REVIEW_AT = '2026-12-28T20:14:51+09:00'
const reviewItems = (['기술 이해', '문제 해결'] as Tag[]).flatMap((tag) => draftQuestions(tag).slice(0, 12).map((text) => toItem(add('FULLSTACK', tag, text, 'AI', REVIEW_AT))))

// 목록에서 분류 조합과 상태를 여러 가지로 볼 수 있게 둔 기록. 검토를 마친 기록(reviewed)은 분류마다 첫 질문만 비공개인 것으로 둔다
const exampleRun = (id: string, job: JobCode, tags: Tag[], countPerTag: number, startedAt: string, finishedAt: string, { reviewed = false, failed = [] as Tag[] } = {}): Omit<RunDetail, 'batchId'> => ({
  id,
  job,
  countPerTag,
  status: failed.length === 0 ? 'DONE' : failed.length === tags.length ? 'FAILED' : 'PARTIAL',
  tags: tags.map((tag) => (failed.includes(tag) ? { tag, step: 'FAILED', generated: 0, duplicated: 0, saved: 0 } : doneTag(tag, countPerTag))),
  startedAt,
  finishedAt,
  pending: 0,
  published: 0,
  hidden: 0,
  items: tags.filter((tag) => !failed.includes(tag)).flatMap((tag) => draftQuestions(tag).slice(0, countPerTag).map((text, i) => {
    const question = add(job, tag, text, 'AI', finishedAt)
    if (reviewed) Object.assign(question, i === 0 ? { state: 'HIDDEN' } : { state: 'PUBLIC' })
    return toItem(question)
  })),
})

// '생성 중' 모양을 언제나 볼 수 있게 끝나지 않는 기록을 하나 둔다. 새로 생성하는 것은 막지 않는다
const ALWAYS_RUNNING = 'run-16'

let runs: RunDetail[] = ([
  {
    ...exampleRun(ALWAYS_RUNNING, 'DEVOPS', ['협업'], 10, '2026-12-29T14:10:26+09:00', '2026-12-29T14:10:52+09:00'),
    status: 'RUNNING',
    finishedAt: null,
    tags: [doneTag('협업', 10), { tag: 'AI 활용', step: 'GENERATING', generated: 0, duplicated: 0, saved: 0 }],
  },
  exampleRun('run-7', 'FRONTEND', ['기술 이해', '협업', 'AI 활용'], 10, '2026-12-29T18:32:10+09:00', '2026-12-29T18:33:02+09:00'),
  exampleRun('run-6', 'AI_ML', ['AI 활용'], 15, '2026-12-29T10:05:44+09:00', '2026-12-29T10:06:09+09:00', { reviewed: true }),
  {
    id: 'run-3',
    job: 'FULLSTACK',
    countPerTag: 12,
    status: 'DONE',
    tags: [doneTag('기술 이해', 12), doneTag('문제 해결', 12)],
    startedAt: '2026-12-28T20:14:08+09:00',
    finishedAt: REVIEW_AT,
    pending: 0,
    published: 0,
    hidden: 0,
    items: reviewItems,
  },
  exampleRun('run-5', 'DEVOPS', ['문제 해결', '협업'], 10, '2026-12-28T15:20:31+09:00', '2026-12-28T15:21:08+09:00', { reviewed: true, failed: ['협업'] }),
  exampleRun('run-4', 'SECURITY', ['협업'], 10, '2026-12-28T09:41:17+09:00', '2026-12-28T09:41:29+09:00', { failed: ['협업'] }),
  {
    id: 'run-2',
    job: 'BACKEND',
    countPerTag: 32,
    status: 'DONE',
    tags: [doneTag('AI 활용', 30, 2)],
    startedAt: '2026-11-21T00:48:22+09:00',
    finishedAt: '2026-11-21T00:49:15+09:00',
    pending: 0,
    published: 0,
    hidden: 0,
    items: [
      duplicateOf('자동완성', '코드 자동완성 도구와 채팅형 AI 도구는 각각 어떤 작업에 쓰는 편인가요? 그렇게 나눈 이유를 말해 주세요.', 0.81),
      duplicateOf('버전이 바뀌면', '사용하던 AI 모델이 새 버전으로 바뀌었을 때 계속 쓸지 어떻게 판단하겠습니까?', 0.78),
      ...savedItems('AI 활용'),
    ],
  },
  {
    id: 'run-1',
    job: 'BACKEND',
    countPerTag: 50,
    status: 'PARTIAL',
    tags: [doneTag('기술 이해', 50), doneTag('문제 해결', 50), doneTag('협업', 50), { tag: 'AI 활용', step: 'FAILED', generated: 0, duplicated: 0, saved: 0 }],
    startedAt: '2026-11-20T23:53:31+09:00',
    finishedAt: '2026-11-20T23:56:41+09:00',
    pending: 0,
    published: 0,
    hidden: 0,
    items: [...savedItems('기술 이해'), ...savedItems('문제 해결'), ...savedItems('협업')],
  },
  exampleRun('run-8', 'SECURITY', ['기술 이해', '문제 해결'], 10, '2026-12-27T16:08:12+09:00', '2026-12-27T16:08:51+09:00', { reviewed: true }),
  exampleRun('run-9', 'AI_ML', ['기술 이해', '문제 해결'], 10, '2026-12-22T11:30:05+09:00', '2026-12-22T11:30:44+09:00', { reviewed: true }),
  exampleRun('run-10', 'FRONTEND', ['문제 해결'], 12, '2026-12-18T15:47:20+09:00', '2026-12-18T15:47:43+09:00', { reviewed: true }),
  exampleRun('run-11', 'DEVOPS', ['기술 이해', 'AI 활용'], 8, '2026-12-11T10:12:36+09:00', '2026-12-11T10:13:10+09:00', { reviewed: true }),
  exampleRun('run-12', 'FULLSTACK', ['협업', 'AI 활용'], 10, '2026-12-08T17:25:02+09:00', '2026-12-08T17:25:40+09:00', { reviewed: true }),
  exampleRun('run-13', 'SECURITY', ['협업'], 10, '2026-12-28T09:52:30+09:00', '2026-12-28T09:52:51+09:00', { reviewed: true }),
  exampleRun('run-14', 'AI_ML', ['협업'], 10, '2026-12-01T13:06:18+09:00', '2026-12-01T13:06:39+09:00', { reviewed: true }),
  exampleRun('run-15', 'SECURITY', ['AI 활용'], 10, '2026-11-27T18:40:55+09:00', '2026-11-27T18:41:17+09:00', { reviewed: true }),
] as Omit<RunDetail, 'batchId'>[]).map((run) => ({ ...run, batchId: run.id })).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))

/** 질문의 지금 문장과 상태를 기록에 반영한다 (검토하거나 수정한 결과가 기록에도 보인다) */
const withQuestions = (run: RunDetail): RunDetail => {
  const items = run.items.map((item) => (item.questionId ? toItem(find(item.questionId)) : item))
  const count = (state: QuestionState) => items.filter((i) => i.state === state).length
  return { ...run, items, pending: count('PENDING'), published: count('PUBLIC'), hidden: count('HIDDEN') }
}

export async function fetchRuns(): Promise<RunSummary[]> {
  await wait(150)
  return copy(runs.map(withQuestions).map(({ items: _items, ...summary }) => summary))
}

export async function fetchRun(id: string): Promise<RunDetail> {
  await wait(150)
  const run = runs.find((r) => r.id === id)
  if (!run) throw new Error('생성 기록을 찾을 수 없어요.')
  return copy(withQuestions(run))
}

export async function startRuns(jobs: JobCode[], tags: Tag[], countPerTag: number): Promise<RunSummary[]> {
  await wait()
  if (runs.some((r) => (r.status === 'RUNNING' || r.status === 'WAITING') && r.id !== ALWAYS_RUNNING)) throw new Error('이미 질문을 만들고 있어요. 끝난 뒤 다시 시도해 주세요.')
  const batchId = crypto.randomUUID()
  const started = jobs.map((job): RunDetail => ({
    id: crypto.randomUUID(),
    batchId,
    job,
    countPerTag,
    status: 'WAITING',
    tags: tags.map((tag) => ({ tag, step: 'WAITING', generated: 0, duplicated: 0, saved: 0 })),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    pending: 0,
    published: 0,
    hidden: 0,
    items: [],
  }))
  runs = [...started, ...runs]
  void (async () => {
    for (const run of started) await progress(run)
  })()
  return copy(started)
}

/** 서버의 생성 순서를 그대로 흉내 낸다: 분류마다 만들기 → 겹치는지 확인 → 저장 */
async function progress(run: RunDetail) {
  run.status = 'RUNNING'
  run.startedAt = new Date().toISOString()
  for (const row of run.tags) {
    // 01. 만들기 | 이미 있는 질문은 최대 2개까지만 섞어 겹침을 보여 준다
    row.step = 'GENERATING'
    await wait(2600)
    const origins = questions.filter((q) => q.job === run.job && q.tag === row.tag)
    const drafts = draftQuestions(row.tag)
    const repeated = drafts.filter((text) => origins.some((q) => q.question === text)).slice(0, 2)
    const fresh = drafts.filter((text) => !origins.some((q) => q.question === text))
    const texts = [...repeated, ...fresh].slice(0, run.countPerTag)
    row.generated = texts.length

    // 02. 겹치는지 확인
    row.step = 'COMPARING'
    await wait(1600)

    // 03. 저장 | 겹치는 질문은 빼고 이유를 남긴다
    for (const question of texts) {
      const origin = questions.find((q) => q.job === run.job && q.tag === row.tag && q.question === question)
      const closest = origin ? { id: origin.id, question: origin.question, similarity: 1 } : null
      const questionId = origin ? null : add(run.job, row.tag, question, 'AI').id
      run.items.push({ tag: row.tag, question, questionId, state: origin ? null : 'PENDING', closest })
      if (origin) row.duplicated++
      else row.saved++
    }
    row.step = 'DONE'
  }
  run.status = 'DONE' satisfies RunStatus
  run.finishedAt = new Date().toISOString()
}

/* ───────── 화상 면접 질문 세트 ───────── */

const videoSet = (setNo: number, name: string, questions: string[]): VideoSet => ({ setNo, name, state: 'PUBLIC', createdAt: '2026-12-06T18:10:00+09:00', questions })
// 실제 DB에 들어 있는 세 세트와 같은 내용
let videoSets: VideoSet[] = [
  videoSet(3, 'AI 활용', [
    '개발할 때 AI를 어떻게 활용하고 있나요?',
    '최근에 AI를 활용해 해결한 작업 하나를 골라, 어떤 순서로 진행했는지 설명해 주세요.',
    'AI에게 맡기는 일과 직접 하는 일은 어떤 기준으로 나누나요?',
    '최근에 관심 있게 본 AI 이슈는 무엇인가요?',
    'AI가 발전하면서 개발자의 역할은 어떻게 바뀔 거라고 생각하나요?',
  ]),
  videoSet(2, '프로젝트', [
    '지금까지 진행한 프로젝트 중 하나를 골라, 어떤 구조로 만들었는지 설명해 주세요.',
    '그 구조로 설계했을 때, 가장 중요하게 고려한 점은 무엇인가요?',
    '서비스 규모가 커진다면, 지금 구조에서 가장 먼저 한계가 올 부분은 어디인가요? 그 부분은 어떻게 개선할 수 있을까요?',
    '개발하면서 처음 예상과 달랐던 부분이 있었나요? 그때 어떻게 대응했는지 말씀해 주세요.',
    '이 프로젝트를 다시 만든다면 가장 먼저 바꾸고 싶은 부분은 무엇인가요?',
  ]),
  videoSet(1, '공통', [
    '간단하게 자기소개 부탁드립니다.',
    '최근 진행한 프로젝트의 전체 구조를 설명하고, 그중 본인이 담당한 부분을 말씀해 주세요.',
    '개발하면서 가장 어려웠던 문제는 무엇이었고, 어떻게 해결했나요?',
    '팀원과 의견이 달랐던 경험이 있나요? 그때 어떻게 조율했는지 말씀해 주세요.',
    '평소 개발할 때 AI를 어떻게 활용하고 있나요?',
  ]),
]

export async function fetchVideoSets(): Promise<VideoSet[]> {
  await wait(150)
  return copy(videoSets)
}

export async function createVideoSet(name: string, texts: string[]): Promise<number> {
  // 서버는 질문 음성까지 만드느라 오래 걸린다. 기다리는 모양을 볼 수 있게 늦춘다
  await wait(1200)
  if (videoSets.some((s) => s.name === name)) throw new Error('같은 이름의 세트가 이미 있어요.')
  const created: VideoSet = { setNo: Math.max(...videoSets.map((s) => s.setNo)) + 1, name, state: 'HIDDEN', createdAt: new Date().toISOString(), questions: texts }
  videoSets = [created, ...videoSets]
  return created.setNo
}

/** 질문이 하나라도 바뀌면 비공개로 바뀐다. 이름만 고치면 상태는 그대로다 */
export async function updateVideoSet(setNo: number, name: string, texts: string[]): Promise<void> {
  await wait()
  const found = videoSets.find((s) => s.setNo === setNo)
  if (!found) throw new Error('세트를 찾을 수 없어요.')
  if (videoSets.some((s) => s.setNo !== setNo && s.name === name)) throw new Error('같은 이름의 세트가 이미 있어요.')
  if (texts.some((text, i) => text !== found.questions[i])) found.state = 'HIDDEN'
  Object.assign(found, { name, questions: texts })
}

export async function setVideoSetState(setNo: number, state: 'PUBLIC' | 'HIDDEN'): Promise<void> {
  await wait()
  const found = videoSets.find((s) => s.setNo === setNo)
  if (!found) throw new Error('세트를 찾을 수 없어요.')
  found.state = state
}
