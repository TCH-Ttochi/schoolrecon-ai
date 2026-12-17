import { Hono } from 'hono'
import { type Bindings, rateLimited } from './lib'
import { byId, type School, type Report, type Info } from '../src/schools'
import { scout } from './scout'
import { notices } from './notices'

const app = new Hono<{Bindings: Bindings}>().basePath('/api')
const day = (offset=0)=>new Date(Date.now()+32400000+offset*86400000).toISOString().slice(0,10)
const stamp = (offset:number)=>day(offset).replaceAll('-','')
const formatDay=(date:string)=>date.replace(/(\d{4})(\d\d)(\d\d)/,'$1-$2-$3')
type Row = Record<string,string>
async function neis(service:string,params:Record<string,string>):Promise<Row[]> {
  const query = new URLSearchParams({Type:'json',...params})
  const response=await fetch(`https://open.neis.go.kr/hub/${service}?${query}`,{signal:AbortSignal.timeout(6500)})
  if(!response.ok)throw new Error('NEIS unavailable')
  const data=await response.json<Record<string,[{head:{list_total_count:number}[]},{row:Row[]}]> & {RESULT?:{CODE:string}}>()
  if(data.RESULT?.CODE==='INFO-200') return []
  if(!data[service]?.[1]?.row)throw new Error('No data')
  const [meta,{row}]=data[service]
  // 나이스 공개 조회는 한 번에 5행을 준다. 일정이 많은 주는 앞·뒤로 나눠 읽는다.
  if(service==='SchoolSchedule'&&meta.head[0].list_total_count>row.length){
    const start=Date.parse(formatDay(params.AA_FROM_YMD)),end=Date.parse(formatDay(params.AA_TO_YMD))
    if(end-start===6*86400000){
      const offset=(n:number)=>new Date(start+86400000*n).toISOString().slice(0,10).replaceAll('-','')
      const pages=await Promise.all([0,3,5].map((n,i)=>neis(service,{...params,AA_FROM_YMD:offset(n),AA_TO_YMD:offset([2,4,6][i])})))
      return pages.flat()
    }
  }
  return row
}
const neisId=(r:Row)=>`N${r.ATPT_OFCDC_SC_CODE}-${r.SD_SCHUL_CODE}`
function toSchool(row:Row):School {
  return {id:neisId(row),name:row.SCHUL_NM,kind:row.SCHUL_KND_SC_NM,address:row.ORG_RDNMA,sector:row.FOND_SC_NM}
}
async function findSchool(id:string){
  if(byId.has(id))return byId.get(id)
  if(!/^N[A-Z]\d{2}-\d{6,10}$/.test(id))return
  const [office,code]=id.slice(1).split('-')
  const [row]=await neis('schoolInfo',{ATPT_OFCDC_SC_CODE:office,SD_SCHUL_CODE:code})
  return row && neisId(row)===id?toSchool(row):undefined
}
async function details(s:School):Promise<Info>{
  if(s.id.startsWith('U'))return {events:[],status:'university'}
  const parts=s.address.split(' ')
  const region:Record<string,string>={'서울':'B10','부산':'C10','대구':'D10','인천':'E10','광주':'F10','대전':'G10','울산':'H10','세종':'I10','경기':'J10','강원':'K10','충청북':'M10','충청남':'N10','전북':'P10','전라북':'P10','전라남':'Q10','경상북':'R10','경상남':'S10','제주':'T10'}
  const code=Object.entries(region).find(([prefix])=>s.address.startsWith(prefix))?.[1]
  const rows=await neis('schoolInfo',{SCHUL_NM:s.name,...(code?{ATPT_OFCDC_SC_CODE:code}:{})})
  const matches=rows.filter(r=>r.SCHUL_NM===s.name)
  const row=matches.find(r=>r.ORG_RDNMA===s.address||neisId(r)===s.id)??matches.find(r=>r.ORG_RDNMA?.includes(parts.slice(1,3).join(' ')))??(code&&matches.length===1?matches[0]:undefined)
  if(!row)return {events:[],status:'empty'}
  const url=row.HMPG_ADRES?.trim()??''
  const website=/^https?:\/\//i.test(url)?url:/^[\w.-]+\.[a-z]+(\/.*)?$/i.test(url)?`https://${url}`:undefined
  const codes={ATPT_OFCDC_SC_CODE:row.ATPT_OFCDC_SC_CODE,SD_SCHUL_CODE:row.SD_SCHUL_CODE}
  const [pages,lunches,latest]=await Promise.all([
    Promise.allSettled([0,7,14,21,28,35].map(n=>neis('SchoolSchedule',{
      ...codes,AA_FROM_YMD:stamp(n),AA_TO_YMD:stamp(n+6)
    }))),
    neis('mealServiceDietInfo',{...codes,MMEAL_SC_CODE:'2',MLSV_FROM_YMD:stamp(0),MLSV_TO_YMD:stamp(13)}).catch(()=>undefined),
    notices(website,s.name,day()).catch(error=>{console.info('학교 게시판 조회 생략',error.name,error.message.slice(0,60));return []}),
  ])
  const found=new Map<string,Info['events'][number]>()
  for(const page of pages)if(page.status==='fulfilled')for(const event of page.value){
    if(!event.EVENT_NM||/토요휴업일|공휴일|일요일/.test(event.EVENT_NM))continue
    found.set(event.AA_YMD+event.EVENT_NM,{date:formatDay(event.AA_YMD),name:event.EVENT_NM,detail:event.EVENT_CNTNT?.trim()||undefined})
  }
  const meals=lunches?.filter(meal=>meal.DDISH_NM&&meal.MMEAL_SC_CODE==='2').map(meal=>({
    date:formatDay(meal.MLSV_YMD),calories:meal.CAL_INFO,menu:meal.DDISH_NM.split(/<br\s*\/?>/i).map(s=>s.trim()).filter(Boolean),
  }))
  const profile=[row.HS_SC_NM,row.SPCLY_PURPS_HS_ORD_NM,row.COEDU_SC_NM?.replace('남여공학','남녀공학'),row.FOND_YMD?.length===8?`${row.FOND_YMD.slice(0,4)}년 설립`:''].filter(Boolean)
  return {website,phone:row.ORG_TELNO,profile,meals,notices:latest,events:[...found.values()].sort((a,b)=>a.date.localeCompare(b.date)),status:pages.some(p=>p.status==='rejected')?'error':'ok'}
}
async function cache<T>(db:D1Database,id:string){
  const result=await db.prepare('SELECT data FROM school_cache WHERE id=? AND expires>?').bind(id,Date.now()).first<{data:string}>()
  return result?JSON.parse(result.data) as T:undefined
}
async function save(db:D1Database,id:string,value:unknown){
  await db.prepare('INSERT OR REPLACE INTO school_cache(id,data,expires) VALUES(?,?,?)').bind(id,JSON.stringify(value),Date.now()+21600000).run()
}

app.get('/health',c=>c.json({ok:true}))
app.get('/extra',async c=>{
  const q=c.req.query('q')?.trim()||''
  if(q.length<2||q.length>50)return c.json([])
  const list=await neis('schoolInfo',{SCHUL_NM:q})
  return c.json(list.map(toSchool))
})
app.get('/info/:id',async c=>{
  const key=`calendar:${c.req.param('id')}`
  const saved=await cache<Info>(c.env.DB,key)
  if(saved)return c.json({...saved,events:saved.events.filter(event=>event.date>=day()),meals:saved.meals?.filter(meal=>meal.date>=day())})
  const s=await findSchool(c.req.param('id'))
  if(!s)return c.json({error:'학교를 찾을 수 없어요.'},404)
  const info=await details(s).catch(():Info=>({status:'error',events:[]}))
  if(info.status!=='error')await save(c.env.DB,key,info)
  return c.json(info)
})
app.post('/report/:id/:group',async c=>{
  const group=c.req.param('group')
  if(group!=='entry'&&group!=='student')return c.json({error:'올바른 항목을 선택해 주세요.'},400)
  const focus=c.req.query('focus')
  if(focus!==undefined&&!(group==='entry'?['0','1']:['2','3']).includes(focus))return c.json({error:'올바른 항목을 선택해 주세요.'},400)
  const key=`brief:${group}:${c.req.param('id')}${focus===undefined?'':':'+focus}`
  const saved=await cache<Report>(c.env.DB,key)
  if(saved?.date===day())return c.json(saved)
  if(await rateLimited(c,group,20,600))return c.json({error:'잠시 후 다시 시도해 주세요.'},429)
  const s=await findSchool(c.req.param('id'))
  if(!s)return c.json({error:'학교를 찾을 수 없어요.'},404)
  const report=await scout(c.env,s,group,day(),focus===undefined?undefined:Number(focus))
  if(!report.partial)await save(c.env.DB,key,report)
  return c.json(report)
})
app.onError((error,c)=>{
  console.error('학교 조회 오류',error.name,error.message.slice(0,75))
  return c.json({error:'자료를 가져오지 못했어요. 다시 시도해 주세요.'},503)
})
export default app
