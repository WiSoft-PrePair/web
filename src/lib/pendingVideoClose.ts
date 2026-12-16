import { closeVideoInterview, type VideoSessionItem } from './videoApi'

export type PendingClose = Pick<VideoSessionItem, 'id' | 'setNo' | 'assignedDate'> & {
  answerState: 'saved' | 'unknown' | 'none'
}

// 회원과 면접별로 분리해 다른 탭에서 종료한 면접을 덮어쓰지 않는다.
const prefix = (memberId: string) => `prepair:video-close:${memberId}:`

export function rememberClose(memberId: string, pending: PendingClose) {
  try {
    localStorage.setItem(prefix(memberId) + pending.id, JSON.stringify(pending))
  } catch { /* 저장소를 사용할 수 없어도 현재 화면에서 재시도할 수 있다. */ }
}

export function forgetClose(memberId: string, id: string) {
  try {
    localStorage.removeItem(prefix(memberId) + id)
  } catch { /* 저장소 접근이 차단돼도 종료 응답은 유효하다. */ }
}

export function readPendingCloses(memberId: string) {
  const entries: PendingClose[] = []
  try {
    const start = prefix(memberId)
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(start)) continue
      try {
        const item = JSON.parse(localStorage.getItem(key) ?? 'null')
        if (typeof item?.id !== 'string' || !/^[\w-]+$/.test(item.id) || start + item.id !== key ||
            !Number.isInteger(item.setNo) || !/^\d{4}-\d{2}-\d{2}$/.test(item.assignedDate) ||
            !['saved', 'unknown', 'none'].includes(item.answerState)) continue
        entries.push(item)
      } catch { /* 손상된 항목만 건너뛴다. */ }
    }
  } catch { /* 브라우저가 저장소 접근을 차단한 경우 */ }
  return entries.sort((a, b) => b.assignedDate.localeCompare(a.assignedDate))
}

// 동일 세션의 종료가 확인됐을 때만 대기 정보를 지운다.
export async function confirmClose(memberId: string, id: string) {
  const result = await closeVideoInterview(id)
  if (result?.session_id !== id || result.session_status !== 'DONE' ||
      !['NONE', 'PENDING', 'GENERATING', 'DONE', 'FAILED'].includes(result.report_status)) {
    throw new Error('면접 종료 미확인')
  }
  forgetClose(memberId, id)
  return result.report_status
}
