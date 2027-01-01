// 랜딩 '텍스트 면접' 데모를 public/landing-demo/text.html 한 파일로 만든다.
// 텍스트 면접 화면이나 예시 데이터가 바뀌면 web에서 다시 실행한다: node landing-demo/build.mjs
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const req=createRequire(resolve('package.json'))
const {build}=await import(req.resolve('vite'))
const tw=(await import(req.resolve('@tailwindcss/vite'))).default
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const entry=resolve('src/preview-entry.jsx')
const mocks=resolve('src/preview-records.js')
const built=await build({configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("production")},envDir:false,publicDir:false,plugins:[{
 name:'practice-preview',enforce:'pre',
 resolveId(id){if(id===entry||id===mocks)return id
 // 서버 호출은 모두 예시 데이터로 바꾼다.
 if(id.endsWith('/lib/pendingVideoClose')||id==='./videoApi'||id.endsWith('/lib/questionApi')||id.endsWith('/lib/videoApi')||id.endsWith('/lib/api'))return mocks},
 load(id){if(id===entry)return read('scene.jsx')
 if(id===mocks)return read('records.js')},
 transform(code,id){if(id.endsWith('/components/BottomSheet.tsx'))return code.replaceAll('y: 32','y: 8').replaceAll('duration: 0.18','duration: 0.28')
 // 분류 창을 먼저 닫고 질문을 받는다.
 if(id.endsWith('/pages/AnswerList.tsx')){
  if(!code.includes('setAssigning(true)\n'))throw new Error('질문 받기 코드가 바뀌었습니다')
  code=code.replace('setAssigning(true)\n','setAssigning(true)\n    setCreating(false)\n')
 }
 if(id.endsWith('/pages/TextAnswer.tsx')){
  // 점수 숫자와 원이 같은 속도로 함께 올라가게 한다.
  const ring='duration: reduceMotion ? 0 : 1.2, ease: [0.22, 1, 0.36, 1]', label="{score ?? '—'}"
  if(!code.includes(ring)||!code.includes(label))throw new Error('점수 표시 코드가 바뀌었습니다')
  code="import { animate as countUp } from 'motion/react'\n"+code.replace(ring,'duration: reduceMotion ? 0 : 1.5, ease: [0.45, 0, 0.2, 1]').replace(label,'<DemoScore value={score} />')+`
function DemoScore({ value }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (value === undefined) return
    const run = countUp(0, value, { duration: reduce ? 0 : 1.5, ease: [0.45, 0, 0.2, 1], onUpdate: v => setN(Math.round(v)) })
    return () => run.stop()
  }, [value])
  return value === undefined ? '—' : n
}
`}
 if(id.includes('/src/pages/')&&id.endsWith('.tsx'))return code.replaceAll('localStorage.getItem(TOUR_KEY)',"'1'").replaceAll('localStorage.getItem(COLLAPSED_KEY)','null').replaceAll('sessionStorage.getItem(key)','null').replaceAll('reduceMotion ? 0 : 0.14','0.01')}
},tw()],build:{write:false,assetsInlineLimit:1000000,lib:{entry,formats:['iife'],name:'Practice'},rolldownOptions:{output:{codeSplitting:false}}}})
const {output}=Array.isArray(built)?built[0]:built
const css=output.find(x=>x.fileName.endsWith('.css')).source
const js=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const fontLinks = readFileSync('index.html','utf8').split('\n')
  .filter(line => line.includes('rel="stylesheet"') && /fonts\.googleapis\.com|cdn\.jsdelivr\.net/.test(line)).join('\n')
const demoCSS = `
html,body,.thin-scroll{scrollbar-width:none}
html::-webkit-scrollbar,::-webkit-scrollbar{display:none}
#root:has([aria-controls="answer-sidebar"][aria-expanded="false"]) main{zoom:1.06;padding:15px 3.6vw 0;transition:none}
#root:has([aria-controls="answer-sidebar"][aria-expanded="false"])>*>header{display:none}
#root:has([aria-controls="answer-sidebar"][aria-expanded="false"]) .app-panel{margin-top:0;border-top-width:0;border-radius:0}
[aria-controls="answer-sidebar"][aria-expanded="false"]{visibility:hidden}
main div:has(>#answer-panel)>div:first-child{padding-top:0}
#answer-panel .video-report-card.p-5{padding-block:18px}
#answer-sidebar{transition:none}
@media(max-width:899px){[data-tour="tag-menu"]{right:-44px}}
section[aria-label="선택한 답변과 피드백"]{animation:demo-fade .45s ease-out backwards}
section[aria-label="종합 평가"] .mt-4{min-height:56px}
@media(min-width:900px){#answer-panel div.grid.items-start{grid-template-columns:1fr 1fr}}
#answer-panel>header{padding-block:12px 16px}
#answer-panel section:has(>#answer-feedback-title){padding-top:12px}
#answer-feedback-title{margin-bottom:12px}
#answer-panel .space-y-4>*+*{margin-top:14px}
#answer-panel section[aria-label="종합 평가"] section{padding-block:18px}
#answer-panel section[aria-label="종합 평가"] .mt-4{margin-top:10px}
[role="meter"] circle+circle{animation:demo-fade .3s ease-out backwards}
.mark-sweep{animation:mark-sweep 1.1s cubic-bezier(.45,0,.25,1) both;animation-delay:.9s!important}
[data-mark-box]>div>span{line-height:16px;animation:demo-fade .5s .9s ease-out both}
@keyframes demo-fade{from{opacity:0}}
textarea{min-height:0;height:clamp(190px,32vh,260px)}
`
const page=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; img-src data:; font-src data: https://fonts.gstatic.com https://cdn.jsdelivr.net">${fontLinks}<style>${css}${demoCSS}</style><body><div id="root"></div><script>${js}</script></body></html>`
writeFileSync(resolve('public/landing-demo/text.html'),page)
