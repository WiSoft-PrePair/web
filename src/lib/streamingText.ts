// Animate only the presentation of recognition results; never change their text.
export function createStreamingText(
  onText: (value: string) => void,
  schedule: (callback: () => void) => () => void = callback => {
    const timer = setTimeout(callback, 22)
    return () => clearTimeout(timer)
  },
) {
  const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' })
  const segments = (value: string) => Array.from(segmenter.segment(value), part => part.segment)
  let displayed: string[] = []
  let target: string[] = []
  let cancel: (() => void) | null = null
  let generation = 0
  let framesLeft = 16
  let disposed = false

  function clear() {
    generation++
    cancel?.()
    cancel = null
  }

  function queue() {
    if (disposed || cancel) return
    const current = generation
    cancel = schedule(() => {
      if (disposed || current !== generation) return
      cancel = null
      let common = 0
      while (common < displayed.length && common < target.length && displayed[common] === target[common]) common++
      // Preserve the stable prefix, replace revised interim text, and catch up
      // large recognition bursts within sixteen frames rather than typing forever.
      const count = Math.max(1, Math.ceil((target.length - common) / framesLeft))
      displayed = target.slice(0, common + count)
      framesLeft = Math.max(1, framesLeft - 1)
      onText(displayed.join(''))
      if (displayed.length < target.length) queue()
    })
  }

  return {
    reset(value: string) {
      if (disposed) return
      clear()
      displayed = target = segments(value)
    },
    update(value: string) {
      if (disposed) return
      target = segments(value)
      framesLeft = 16
      if (displayed.join('') === value) { clear(); return }
      queue()
    },
    flush() {
      if (disposed) return
      clear()
      if (displayed.join('') === target.join('')) return
      displayed = target
      onText(displayed.join(''))
    },
    dispose() {
      disposed = true
      clear()
    },
  }
}
