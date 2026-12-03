/**
 * SSE(text/event-stream) 글자를 이벤트로 나눈다. 받은 글자를 push로 넣으면 이벤트가 끝날 때마다 onEvent를 부른다.
 * 줄 끝(\n, \r\n, \r)과 읽기 경계가 어디서 잘려도 같은 결과가 나온다. 규칙: https://html.spec.whatwg.org/multipage/server-sent-events.html (콜론 뒤 공백만 예외)
 */
export function createSseParser(onEvent: (event: string, data: string) => void) {
  let buffer = ''
  let event = ''
  let data: string[] = []

  const line = (text: string) => {
    // 빈 줄: 이벤트 하나가 끝났다
    if (text === '') {
      if (data.length) onEvent(event || 'message', data.join('\n'))
      event = ''
      data = []
      return
    }
    const colon = text.indexOf(':')
    const field = colon < 0 ? text : text.slice(0, colon)
    // 표준은 콜론 뒤 공백 한 칸을 지우지만, 서버(Spring)는 그 공백을 넣지 않는다. 그래서 글자 앞 공백은 실제 내용이라 지우지 않는다
    const value = colon < 0 ? '' : text.slice(colon + 1)
    if (field === 'event') event = value
    else if (field === 'data') data.push(value)
  }

  return (text: string) => {
    buffer += text
    for (let end = /\r\n|\r|\n/.exec(buffer); end; end = /\r\n|\r|\n/.exec(buffer)) {
      // 끝에 \r만 왔으면 다음 읽기에서 \n이 이어질 수 있어 기다린다
      if (end[0] === '\r' && end.index === buffer.length - 1) return
      line(buffer.slice(0, end.index))
      buffer = buffer.slice(end.index + end[0].length)
    }
  }
}
