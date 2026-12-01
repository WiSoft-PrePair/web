/** 선택할 수 있는 직무 (서버 Job 코드와 같은 목록). 앞 3개는 개발자(웹), 뒤 3개는 엔지니어 — 화면에서 3개씩 두 줄로 놓는다 */
export const JOBS = [
  { code: 'BACKEND', title: '백엔드 개발자' },
  { code: 'FRONTEND', title: '프론트엔드 개발자' },
  { code: 'FULLSTACK', title: '풀스택 개발자' },
  { code: 'AI_ML', title: 'AI 엔지니어' },
  { code: 'DEVOPS', title: 'DevOps 엔지니어' },
  { code: 'SECURITY', title: '보안 엔지니어' },
] as const

/** 서버로 보내는 직무 코드 (예: 'BACKEND') */
export type JobCode = (typeof JOBS)[number]['code']

/** 코드 → 화면 이름. 목록에 없는 값(예전 자유 입력)은 그대로 보여 준다 */
export function jobTitle(code: string) {
  return JOBS.find((j) => j.code === code)?.title ?? code
}
