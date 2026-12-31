import type { KeyboardEvent } from 'react'

/** Enter는 줄을 바꾸지 않고 다음 칸(마지막이면 저장 버튼)으로 간다. 한글 조합을 끝내는 Enter와 화면에 없는 칸은 넘긴다 */
export function focusNextField(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
  e.preventDefault()
  const fields = [...e.currentTarget.form!.querySelectorAll<HTMLElement>('input, textarea, button[type="submit"]')].filter((el) => el.offsetParent)
  fields[fields.indexOf(e.currentTarget) + 1]?.focus()
}

/** 소리 내어 읽을 문장이라 줄바꿈은 빈칸으로 바꾼다 */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
