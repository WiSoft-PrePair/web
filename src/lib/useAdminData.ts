import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import type { JobCode } from '../components/jobs'
import type { Tag } from '../data/questions'

/** 관리자 틀(AdminLayout)이 하위 화면에 넘기는 것 */
export type AdminContext = {
  /** 질문이 만들어지거나 바뀔 때마다 달라지는 값. 화면이 목록을 다시 읽는 신호로 쓴다 */
  version: number
  /** 질문을 고친 뒤 부른다. 목록과 메뉴의 개수가 함께 새로워진다 */
  refresh: () => void
  running: boolean
  /** 새 생성을 시작한 뒤 부른다. 끝날 때까지 진행을 지켜보고, 끝나면 알린다 */
  started: () => void
  openGenerate: (preset?: { job?: JobCode; tags?: Tag[] }) => void
  /** undo를 주면 알림에 되돌리기 버튼이 붙고 더 오래 떠 있다 */
  notify: (text: string, undo?: () => Promise<void>) => void
}
export const useAdmin = () => useOutletContext<AdminContext>()

export const errorText = (error: unknown) => (error instanceof Error && error.message ? error.message : '다시 시도해 주세요.')

// 한 번 읽은 값. 화면을 떠났다 돌아오면 이 값부터 보이고 뒤에서 새로 읽는다. 새로고침하면 비워진다
// key 끝의 version은 뺀다: 질문을 고친 뒤 돌아와도 비지 않고 이전 값에서 새 값으로 바뀐다
const seen = new Map<string, unknown>()
const nameOf = (key: string) => key.slice(0, key.lastIndexOf(':'))

/**
 * 데이터 읽기: key가 바뀌면 다시 읽고, 새 값이 올 때까지 이전 값을 유지해 화면이 깜빡이지 않는다.
 * 늦게 도착한 이전 응답은 버린다.
 */
export function useAdminData<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>(() => ({ key: '', data: seen.get(nameOf(key)) as T | undefined }))
  const latest = useRef(0)
  const loader = useRef(load)
  useEffect(() => {
    loader.current = load
  })

  const reload = useCallback(async () => {
    const turn = ++latest.current
    try {
      const data = await loader.current()
      if (turn !== latest.current) return
      seen.set(nameOf(key), data)
      setState({ key, data })
    } catch (error) {
      if (turn === latest.current) setState((prev) => ({ ...prev, key, error: errorText(error) }))
    }
  }, [key])

  useEffect(() => {
    void reload()
    return () => {
      latest.current++
    }
  }, [reload])

  return { data: state.data, error: state.error, loading: state.key !== key, reload }
}

/** 켜져 있는 동안 되풀이해 읽는다. 앞의 응답을 받은 뒤에 쉬었다가 다시 읽어 요청이 겹치지 않는다 */
export function usePolling(on: boolean, load: () => Promise<void>, ms: number) {
  useEffect(() => {
    if (!on) return
    let timer = 0
    let stopped = false
    const next = () => {
      timer = window.setTimeout(() => void load().then(() => { if (!stopped) next() }), ms)
    }
    next()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [on, load, ms])
}

/** '26.11.20 23:53'. 해가 바뀌어도 길이가 같아 표의 칸 폭이 어긋나지 않는다 */
export function dateTime(iso: string) {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getFullYear() % 100)}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
