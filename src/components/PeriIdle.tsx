import periSeated from '../assets/brand/peri-seated.webp'

/** 빈 화면·질문 창의 페리: 앉아 있는 페리 그림 (움직임 없음). className으로 크기를 정한다 */
export function PeriIdle({ className = 'w-[76px]' }: { className?: string }) {
  return <img src={periSeated} alt="" aria-hidden draggable={false} width={320} height={320} className={`block aspect-square ${className}`} />
}
