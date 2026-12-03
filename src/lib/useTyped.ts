import { useEffect, useRef, useState } from 'react'

/** 피드백의 글 칸: 위에서 아래(summary → guide → followUps) 순서로 이어서 보여 준다 */
export type Parts = { summary: string; guide: string; followUps: string[] }

const BASE = 50 // 기본 속도 (초당 글자)
const len = (s: string) => Array.from(s).length // 한글·이모지는 code point 단위

/** 칸들의 글자 수 합 */
export const size = (p: Parts) => len(p.summary) + len(p.guide) + p.followUps.reduce((sum, q) => sum + len(q), 0)

/** 앞에서부터 n글자만. 글자가 아직 하나도 없는 꼬리 질문은 뺀다 */
export function slice(p: Parts, n: number): Parts {
  let left = n
  const take = (s: string) => {
    const t = left > 0 ? Array.from(s).slice(0, left).join('') : ''
    left -= len(s)
    return t
  }
  return { summary: take(p.summary), guide: take(p.guide), followUps: p.followUps.map(take).filter(Boolean) }
}

/**
 * 보여 줄 글자 수: total까지 경과 시간으로 늘린다 (프레임 수와 무관). 기본 초당 50자, 밀린 양이 많으면 밀린 만큼 비례해 빨라진다.
 * 숨긴 탭에서 돌아오면 바로 따라잡고, instant(모션 줄이기)면 늘 total
 */
export function useTyped(total: number, instant: boolean) {
  const [n, setN] = useState(0)
  const pos = useRef(0) // 소수 단위 위치
  const at = useRef(0) // 마지막 프레임 시각
  const frame = useRef(0) // 예약한 프레임 번호
  useEffect(() => {
    if (pos.current > total) {
      pos.current = total // 새로 시작해 글이 줄었다: 처음부터
      setN(total)
    }
    if (instant || pos.current >= total) return
    at.current = performance.now()
    const tick = (now: number) => {
      const dt = Math.max(0, now - at.current) / 1000
      at.current = now
      pos.current = Math.min(total, pos.current + Math.max(BASE, (total - pos.current) * 2) * dt)
      setN(Math.floor(pos.current))
      if (pos.current < total) frame.current = requestAnimationFrame(tick)
    }
    const catchUp = () => {
      if (document.hidden) return
      pos.current = total
      setN(total)
    }
    document.addEventListener('visibilitychange', catchUp)
    frame.current = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame.current)
      document.removeEventListener('visibilitychange', catchUp)
    }
  }, [total, instant])
  return instant ? total : n
}
