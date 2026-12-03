/**
 * 덜 끝난 JSON 읽기 (스트림으로 오는 중인 JSON을 화면에 미리 그릴 때).
 * 열린 문자열·괄호를 닫아 읽어 보고, 안 되면 마지막 쉼표나 여는 괄호 바로 뒤까지 줄여 다시 읽는다. 끝내 못 읽으면 undefined
 */
export function parsePartialJson(text: string): unknown {
  const cuts = new Set([text.length])
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === ',') cuts.add(i)
    else if (c === '{' || c === '[') cuts.add(i + 1)
  }
  for (const cut of [...cuts].sort((a, b) => b - a)) {
    try {
      return JSON.parse(close(text.slice(0, cut)))
    } catch {
      // 덜 끝난 키·숫자·true 같은 값이 끝에 걸렸다: 더 앞에서 잘라 본다
    }
  }
  return undefined
}

/** 열린 문자열과 괄호를 닫는다. 끝의 쉼표는 지우고, 값이 빠진 콜론에는 null을 채운다 */
function close(text: string) {
  const stack: string[] = []
  let inString = false
  let escaped = false
  for (const c of text) {
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') stack.push('}')
    else if (c === '[') stack.push(']')
    else if (c === '}' || c === ']') stack.pop()
  }
  let out = text
  if (inString) out = out.replace(/\\u[0-9a-fA-F]{0,3}$|\\$/, '') + '"'
  out = out.trimEnd()
  if (out.endsWith(',')) out = out.slice(0, -1)
  if (out.endsWith(':')) out += 'null'
  return out + stack.reverse().join('')
}
