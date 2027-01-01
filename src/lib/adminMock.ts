import type { JobCode } from '../components/jobs'
import type { AdminMember } from './adminApi'

/** 회원 현황 예시 데이터. 회원 목록 API가 생기면 adminApi에서 실제 호출로 바꾼다 */
export async function fetchAdminMembers(): Promise<AdminMember[]> {
  await new Promise((resolve) => setTimeout(resolve, 250))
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
