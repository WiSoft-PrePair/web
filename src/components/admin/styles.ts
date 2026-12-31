/**
 * 관리자 글자 규칙. 크기·굵기·색은 이 조합만 쓴다
 * - 페이지 제목 26px 600 paper / 카드·창 제목 16px 500 paper
 * - 이름표·버튼·고른 것 13px 500 paper / 본문·표 내용 13px 400 soft, 입력값은 paper
 * - 머리글 12px 500 mute / 보조 설명 12px 400 mute / 없는 값 emptyText
 */

/** 관리자 화면 공용 모양. 높이는 버튼·입력칸 40px, 간격은 4의 배수로 맞춘다. */
const button = 'inline-flex h-10 shrink-0 items-center justify-center rounded-[10px] px-4 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-35'
export const primaryButton = `${button} bg-cta text-white hover:bg-cta-hover disabled:hover:bg-cta`
export const plainButton = `${button} bg-tint/[0.05] text-soft hover:text-paper`
/** 회색 바탕 위에 놓는 보조 버튼 */
export const outlineButton = `${button} border border-line bg-card text-soft hover:text-paper`

export const dottedLine = 'h-px min-w-0 flex-1 bg-[repeating-linear-gradient(to_right,#e9edf2_0px,#e9edf2_2px,transparent_2px,transparent_4px)]'
/** 입력칸을 쓰는 동안의 표시. 커서만 댔을 때는 바뀌지 않는다 */
export const focusGlow = 'outline-none transition-[border-color,box-shadow] duration-150 focus:border-[#aab2bd] focus:ring-[3px] focus:ring-[#343a43]/8'
export const card = 'rounded-2xl border border-[#e8ebef] bg-card'
export const field = 'rounded-[10px] border border-line bg-card text-[13px] text-paper outline-none transition-colors placeholder:text-mute focus:border-toss'
export const textArea = `${field} block w-full resize-none px-4 py-3.5 text-[16px] leading-[1.65] [field-sizing:content]`

/** 알약 모양 탭: 옅은 회색 통 안에서 고른 것만 흰색으로 떠 보인다 */
export const tabGroup = 'inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-[#e9ebee] p-1 [scrollbar-width:none]'
export const tab = (on: boolean) => `h-8 shrink-0 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors ${on ? 'bg-card font-medium text-paper shadow-[0_1px_2px_rgba(16,24,40,0.1)]' : 'font-medium text-mute hover:text-paper'}`
export const tabCount = 'ml-0.5 text-[13px] font-normal text-mute tabular-nums'

/** 목록 맨 위의 칸 이름 줄 */
export const listHead = 'h-10 items-center border-b border-[#eef0f3] bg-[#fafbfc] text-[13px] text-mute'

/**
 * 관리자 표 공통 규칙
 * - 글: 머리줄 12px, 내용 13px. 내용은 굵게 쓰지 않는다
 * - 높이: 머리줄 40px, 한 줄 52px. 왼쪽 여백 24px
 * - 정렬: 길이가 제각각인 글(직무·분류·질문)은 왼쪽, 길이가 비슷한 짧은 값(개수·상태·날짜)은 머리글까지 가운데
 * - 세로선은 칸 경계에 둔다. 양옆 칸이 가운데 정렬이라 여백이 저절로 같아진다
 */
export const tableHead = 'h-[40px] items-center border-b border-[#e9edf2] text-[12px] font-medium whitespace-nowrap text-mute'
export const tableRow = 'border-b border-dashed border-[#e9edf2] text-[13px] text-soft last:border-b-0'
export const tableLine = 'self-stretch border-l border-[#e9edf2]'
export const emptyText = 'text-[#8b95a1]'
export const pill = 'inline-flex h-7 items-center rounded-full border border-transparent px-3 text-[12px] font-medium whitespace-nowrap'

// 표 위에 놓는 작은 버튼. 파란색은 상태 표시에만 쓰고 버튼은 무채색으로 둔다
export const toolButton = 'inline-flex h-8 items-center rounded-md border px-3 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40'
export const toolButtonDark = 'border-[#252b36] bg-[#252b36] text-white enabled:hover:bg-[#3a414e]'
export const toolButtonLight = 'border-[#d5dae1] bg-card text-soft enabled:hover:bg-[#f3f4f6]'
