// 예시 데이터: 직무·기술 스택은 자리 채움. 직접 분석한 JD로 교체한다. 원문 문장 복사 금지, 원문 링크 필수.
import baemin from '../assets/logos/baemin.webp'
import coupang from '../assets/logos/coupang.webp'
import daangn from '../assets/logos/daangn.webp'
import kakao from '../assets/logos/kakao.webp'
import krafton from '../assets/logos/krafton.webp'
import line from '../assets/logos/line.webp'
import naver from '../assets/logos/naver.webp'
import toss from '../assets/logos/toss.webp'

export type JobPost = {
  id: string
  company: string
  logo: string
  logoFill?: boolean // 색 바탕이 꽉 찬 로고(여백 없이 채움)
  title: string
  career?: string // 경력 조건 (예: 신입, 경력 3년 이상). 원문에 있을 때만
  location?: string // 근무 지역 (예: 서울 강남). 원문에 있을 때만
  stack: string[]
  deadline: string | null // 'YYYY-MM-DD', null=상시
  url: string
}

export const JOB_POSTS: JobPost[] = [
  { id: 'toss', company: '토스', logo: toss, title: '백엔드 개발자', stack: ['Kotlin', 'Spring'], deadline: null, url: 'https://toss.im/career/jobs' },
  { id: 'kakao', company: '카카오', logo: kakao, logoFill: true, title: '서버 개발자', stack: ['Java', 'Spring'], deadline: null, url: 'https://careers.kakao.com/jobs' },
  { id: 'naver', company: '네이버', logo: naver, logoFill: true, title: '프론트엔드 개발자', stack: ['TypeScript', 'React'], deadline: null, url: 'https://recruit.navercorp.com' },
  { id: 'coupang', company: '쿠팡', logo: coupang, logoFill: true, title: '백엔드 개발자', stack: ['Java', 'Spring', 'AWS'], deadline: null, url: 'https://www.coupang.jobs/kr/' },
  { id: 'daangn', company: '당근', logo: daangn, title: '서버 개발자', stack: ['Go', 'PostgreSQL'], deadline: null, url: 'https://careers.daangn.com/jobs/' },
  { id: 'baemin', company: '배달의민족', logo: baemin, title: '백엔드 개발자', stack: ['Java', 'Kotlin', 'AWS'], deadline: null, url: 'https://career.woowahan.com/' },
  { id: 'line', company: 'LINE', logo: line, logoFill: true, title: '프론트엔드 개발자', stack: ['TypeScript', 'Vue'], deadline: null, url: 'https://careers.linecorp.com/ko/jobs' },
  { id: 'krafton', company: '크래프톤', logo: krafton, logoFill: true, title: '서버 개발자', stack: ['C#', 'Redis'], deadline: null, url: 'https://www.krafton.com/careers/' },
]

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** 오늘부터 마감일까지 남은 일수 (상시는 null, 오늘 마감은 0) */
export function daysLeft(deadline: string | null, today = new Date()) {
  if (!deadline) return null
  return Math.round((new Date(`${deadline}T00:00:00`).getTime() - day(today)) / 86_400_000)
}

/** 마감이 지난 공고는 뺀다 */
export function openPosts(today = new Date()) {
  return JOB_POSTS.filter((p) => (daysLeft(p.deadline, today) ?? 0) >= 0)
}
