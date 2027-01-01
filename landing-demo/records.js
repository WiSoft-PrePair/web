// 시연 전용 가상 지원자. 날짜는 오늘부터 연습한 날을 거슬러 올라간다.
const rows = [
 ['문제 해결','상품 목록의 응답 시간을 어떻게 줄였나요?', '상품 목록이 느려 Redis에 인기 상품을 저장했습니다. 같은 조회를 반복하지 않으니 응답이 빨라졌습니다.', '상품 20개를 불러올 때 가격 조회가 20번 더 실행됐습니다. 먼저 가격을 한 번에 조회해 쿼리를 21회에서 2회로 줄였습니다. 그래도 반복 조회가 많아 가격을 제외한 상품 정보만 5분간 캐싱했습니다. 동일한 부하에서 p95 응답 시간은 820ms에서 210ms로 줄었습니다.', '가격을 캐시에서 제외한 이유를 한 문장 덧붙여 보세요.', '가격이 바뀌어도 이전 가격이 보이지 않도록 했습니다.', '가격이 바뀌었을 때 오래된 값이 보이지 않게 하려면 어떻게 해야 할까요?',91],
 ['기술 이해','커서 기반 페이지네이션은 언제 유리한가요?', '새 글이 자주 올라오는 피드에 커서를 썼습니다.', '상품 피드에 새 글이 끼어들면 두 번째 페이지에 첫 페이지의 마지막 글이 다시 보였습니다. 마지막 생성 시각과 상품 ID를 커서에 함께 넣어 같은 시각의 상품도 순서가 바뀌지 않게 했습니다.', '임의 페이지 이동이 어려운 점도 짚어 보세요.', '그래서 페이지 번호가 필요한 관리자 화면에는 기존 방식을 유지했습니다.', '커서가 가리키던 상품이 삭제되면 어떻게 되나요?',87],
 ['협업','API 명세가 바뀌었을 때 팀과 어떻게 조율했나요?', '프론트엔드 팀과 상의해 응답 형식을 맞췄습니다.', '가격 필드가 숫자에서 객체로 바뀌면서 앱 구버전이 깨졌습니다. 제가 구버전 응답을 계약 테스트로 고정하고 새 필드를 병행 제공하자고 제안했습니다. 앱 팀은 새 필드로 전환했고 두 팀은 구버전 호출 수를 함께 확인했습니다.', '기존 필드를 제거한 기준도 밝혀 보세요.', '구버전 요청이 2주간 없을 때 제거했습니다.', '두 필드의 값이 달라지는 상황은 어떻게 막았나요?',85],
 ['AI 활용','AI가 제안한 코드를 어떤 기준으로 검증하나요?', '테스트를 작성하고 결과를 확인합니다.', 'AI가 제안한 캐시 키에 판매자 ID가 빠져 있었습니다. 판매자가 다르고 상품 번호가 같은 데이터를 만들어 실패를 재현하고, 키에 판매자 ID를 추가한 뒤 두 응답이 분리되는지 확인했습니다.', '반례를 고른 이유도 이야기해 보세요.', '판매자별로 상품 번호를 따로 부여하는 구조였기 때문입니다.', '모델에 실제 고객 정보를 넣지 않으려면 어떻게 하나요?',89],
 ['문제 해결','중복 주문이 발생한 원인을 어떻게 찾았나요?', '중복 요청을 막는 코드를 넣었습니다.', '결제 응답이 늦어지면 앱이 같은 주문을 재시도했습니다. 주문 요청 ID에 유일 제약을 두고 중복 요청에는 기존 주문 번호를 반환했습니다. 같은 ID로 동시에 30번 요청해 주문이 한 건만 저장되는 것을 확인했습니다.', '실패 후 재시도 정책을 구분해 주세요.', '결제가 거절된 경우에는 새 주문 시도로 처리했습니다.', '처리 중인 요청이 다시 들어오면 무엇을 반환하나요?',88],
 ['기술 이해','인덱스를 추가해도 조회가 느릴 수 있는 이유는 무엇인가요?', '옵티마이저가 인덱스를 쓰지 않을 수 있습니다.', '판매 중인 상품이 전체의 98%라 상태 인덱스로는 읽을 행이 거의 줄지 않았습니다. 실행 계획에서 예상 행 수와 실제 행 수를 비교하고 판매자 ID를 앞에 둔 복합 인덱스를 적용했습니다.', '쓰기 비용까지 고려했는지 알려 주세요.', '사용되지 않는 단일 인덱스도 함께 정리했습니다.', '복합 인덱스의 열 순서를 바꾸면 어떻게 되나요?',83],
 ['협업','리뷰에서 서로 다른 설계 의견을 어떻게 좁혔나요?', '팀원과 장단점을 비교해 결정했습니다.', '주문 알림을 큐로 보낼지 데이터베이스에서 읽을지 의견이 갈렸습니다. 제가 장애 복구와 운영 비용을 비교표로 정리했고, 현재 처리량에서는 기존 데이터베이스로도 목표 시간을 지킬 수 있어 팀원의 안을 택했습니다.', '선택을 다시 검토할 기준도 제시해 보세요.', '알림 지연이 1분을 넘으면 큐 도입을 재검토하기로 했습니다.', '비교표에 가장 큰 영향을 준 항목은 무엇인가요?',84],
 ['문제 해결','배포 직후 오류율이 급증하면 무엇부터 확인하나요?', '먼저 로그를 보고 문제가 생긴 지점을 찾습니다.', '신규 버전의 결제 실패율만 높아져 해당 버전으로 가는 트래픽부터 차단했습니다. 이후 두 버전의 요청을 비교해 결제 통화 기본값이 달라진 것을 발견했습니다.', '조치 후 정상화 여부도 포함해 보세요.', '버전별 오류율과 실제 결제 성공 건수가 회복되는지 확인했습니다.', '배포 전 이 오류를 잡을 방법은 무엇인가요?',81],
 ['AI 활용','생성된 테스트의 품질을 어떻게 판단했나요?', 'AI가 만든 테스트가 통과하는지 확인합니다.', '할인 한도가 적용되는 경계를 검증하려고 한도 계산식을 일부러 바꿨습니다. 기존 테스트가 전부 통과해 한도 바로 아래와 위 금액을 추가했습니다. 같은 변경을 다시 넣었을 때 테스트가 실패했습니다.', '예상값을 계산한 근거도 밝혀 보세요.', '기대 할인액은 기획서의 예시 주문에서 가져왔습니다.', '잘못된 요구사항까지 그대로 검증할 위험은 없나요?',82],
 ['기술 이해','낙관적 락과 비관적 락은 어떻게 선택하나요?', '경합이 적으면 낙관적 락을 씁니다.', '일반 상품은 변경 충돌이 드물어 버전 필드로 충돌을 감지했습니다. 반면 수량이 적은 한정 상품은 재시도가 몰려 재고 행을 짧게 잠그고 결제 요청은 잠금 밖에서 처리했습니다.', '결제 실패 시 재고 처리도 알려 주세요.', '결제 실패 시 예약 수량을 다시 풀었습니다.', '예약 후 결제 응답이 오지 않으면 어떻게 하나요?',80],
 ['협업','신규 팀원의 첫 배포를 어떻게 도왔나요?', '문서를 정리하고 옆에서 설명했습니다.', '처음 배포할 때 제가 막혔던 환경 변수와 롤백 순서를 체크리스트로 작성했습니다. 신규 팀원이 직접 시험 배포를 진행하고 저는 질문이 나온 단계만 기록해 문서에 반영했습니다.', '문서가 실제로 쓰인 사례를 더해 보세요.', '다음 합류자는 체크리스트만 보고 시험 배포를 마쳤습니다.', '문서가 오래되지 않게 하려면 어떻게 해야 할까요?',79],
 ['문제 해결','대용량 파일 업로드 중 메모리 부족을 어떻게 해결했나요?', '파일을 작게 나누어 처리했습니다.', '업로드 요청마다 전체 파일을 메모리에 올리면서 동시 요청 수에 비례해 사용량이 늘었습니다. 파일을 스트림으로 처리하고 동시에 전송할 수 있는 요청 수도 제한했습니다.', '변경 후 측정 방법도 설명해 주세요.', '같은 파일 10개를 동시에 올리며 최대 메모리 사용량을 비교했습니다.', '전송이 중단되면 이미 저장된 조각은 어떻게 하나요?',78],
]
const day = offset => {
 const d=new Date()
 d.setDate(d.getDate()-offset)
 return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}
const label = date => date.slice(5).replace('-','.')+' ('+'일월화수목금토'[new Date(date+'T12:00').getDay()]+')'
export const items=rows.map(([tag,question],i)=>{
 const assignedDate=day([0,0,1,2,2,3,4,5,7,8,9,11][i])
 return {id:String(i+1),tag,question,answered:true,assignedDate,date:label(assignedDate)}
})
const reviews=[
 '',
 '새 글이 끼어들 때 생긴 중복을 먼저 설명해 복합 커서를 택한 이유가 잘 들려요.',
 '계약 테스트와 병행 제공으로 앱 팀의 부담을 덜어 준 과정이 구체적이에요.',
 '상품 번호가 같은 두 판매자를 예로 들어 검증 방법을 재현할 수 있어요.',
 '동시에 보낸 30건이 한 주문으로 남았다는 결과로 중복 방지를 입증했어요.',
 '판매 상품이 98%라는 관찰이 판매자 ID를 앞에 배치한 근거로 이어져요.',
 '자신의 안을 고집하지 않고 복구 비용과 처리량을 함께 검토한 점이 좋아요.',
 '원인 조사보다 결제 피해를 줄이는 조치를 앞세워 우선순위가 분명해요.',
 '계산식을 바꿔도 통과한 테스트를 예로 들어 경계값의 필요성을 보여 줬어요.',
 '일반 상품과 한정 상품의 경합 차이가 두 잠금 전략을 고른 근거로 잘 드러나요.',
 '직접 배포하게 하고 막힌 지점을 기록했다는 설명에서 동료의 입장을 고려한 점이 보여요.',
 '파일 크기와 동시 요청 수를 나눠 각각 다른 대책을 설명한 점이 좋아요.'
]
export function attempts(id){
 const i=Number(id)-1
 const [, ,first,second,guide,reason,follow,score]=rows[i]
 const make=(n,answer,value,summary,tip,phrase,note)=>({
  id:id+'-'+n,answer,date:items[i].date,feedback:{score:value,summary,guide:tip,followUps:[follow],
   highlights:[{start:answer.indexOf(phrase),end:answer.indexOf(phrase)+phrase.length,content:note}]}
 })
 const before=make(1,first,score-19,i===0?'캐시를 썼다는 결정은 보이지만 병목이 어디였는지는 알기 어려워요. 상품 한 페이지를 조회할 때 실행한 쿼리 수부터 설명해 보세요.':'접근 방식은 들었지만 판단의 근거가 빠졌어요. “'+follow+'”에 답할 단서를 한 가지 덧붙여 보세요.',guide,first,guide)
 const after=make(2,second,score,i===0?'쿼리 수와 응답 시간을 따로 제시해 두 개선의 차이가 선명해요. 가격을 제외한 이유까지 말하면 속도와 정확도 사이에서 내린 결정도 드러나요.':reviews[i]+' '+guide,guide+'\n예) '+reason,second.split('. ')[1],guide)
 if(i!==0)return [before,after]
 const middle='상품 20개를 조회할 때 가격 조회가 20번 추가됐습니다. 가격을 한 번에 읽어 쿼리 수를 21회에서 2회로 줄이고 인기 상품은 캐시에 저장했습니다.'
 return [before,make(2,middle,82,'21회에서 2회로 줄인 근거는 명확해요. 사용자도 빨라졌다고 느꼈을지 판단하려면 같은 부하에서의 응답 시간이 필요해요.','변경 전후 p95를 같은 조건에서 비교해 보세요.','21회에서 2회','조회 횟수의 변화가 구체적이에요.'),{...after,id:id+'-3'}]
}

export class ApiError extends Error {}
const member = { memberId: 'sample', nickname: '지우' }
export const useMember = () => member
export const readPendingCloses = () => []
export const logout = async () => {}
export const confirmClose = async () => 'NONE'
export const forgetClose = () => {}

let assigned = false
let answered = false
export function resetPractice() {
  assigned = false
  answered = false
}
function historyItems() {
  const previous = items.slice(1)
  return assigned ? [{ ...items[0], answered }, ...previous] : previous
}
export const fetchQuestions = async ({ tag, keyword }) => ({
  items: historyItems().filter(q => (!tag || q.tag === tag) && (!keyword || q.question.includes(keyword))),
  hasNext: false, nextCursor: null,
})
export const fetchQuestion = async id => {
  const item = items.find(x => x.id === id)
  return { ...item, date: new Date(item.assignedDate + 'T12:00').toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) }
}
export const fetchAnswers = async id => id === '1' && assigned ? [] : attempts(id)
export const fetchTagCounts = async () => {
  const list = historyItems()
  return { total: list.length, counts: Object.fromEntries(list.map(q => [q.tag, list.filter(x => x.tag === q.tag).length])) }
}
export const fetchQuota = async () => ({ limit: 3, used: assigned ? 2 : 1, remaining: assigned ? 1 : 2 })
export const assignQuestion = async () => {
  await new Promise(done => setTimeout(done, 320)) // 분류 창이 완전히 닫힌 뒤 질문 창이 뜨게 한다.
  assigned = true
  return fetchQuestion('1')
}
export const submitAnswer = async (id, text, chunk) => {
  const a = attempts(id).at(-1)
  const { summary, guide, followUps } = a.feedback
  const data = JSON.stringify({ summary, guide, followUps })
  await new Promise(done => setTimeout(done, 1300)) // 실제처럼 '답변을 분석하고 있어요.'를 잠깐 보여 준다.
  chunk(data.slice(0, 15))
  for (let k = 15, n = 4; k < data.length; k += n) {
    await new Promise(done => setTimeout(done, 68))
    chunk(data.slice(k, k + n))
  }
  answered = true
  return { ...a, id: 'demo', answer: text }
}
