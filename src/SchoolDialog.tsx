import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Bookmark, CalendarDays, ChevronRight, ExternalLink, GraduationCap, MapPin, Phone, Radar, School as SchoolIcon, Search, X } from 'lucide-react'
import { levels, search, type School, type Info, type Report } from './schools'

export type Mode = ''|'search'|'saved'|'help'|'detail'
type Props = {mode:Mode;back:Mode;open:(m:Mode)=>void;school?:School;query:string;setQuery:(s:string)=>void;choose:(s:School)=>void}
const labels={search:'학교 검색',saved:'관심 학교',help:'이용 안내',detail:'학교 정찰 결과','':''}
const sources={school:'https://www.data.go.kr/data/15021148/standard.do',uni:'https://www.academyinfo.go.kr/index.do',neis:'https://open.neis.go.kr/'}

function getList(key:string):School[]{
  try{const list=JSON.parse(localStorage.getItem(key)??'[]');return Array.isArray(list)?list:[]}catch{return []}
}
async function load<T>(path:string,signal:AbortSignal,method='GET'):Promise<T>{
  const r=await fetch('/api/'+path,{signal,method})
  if(!r.ok)throw new Error(r.status===429?'요청이 많아요. 잠시 후 다시 시도해 주세요.':'자료를 불러오지 못했어요. 다시 시도해 주세요.')
  return r.json()
}

export function SchoolDialog({mode,open,back,school,query,setQuery,choose}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [level,setLevel]=useState(levels[0])
  const [limit,setLimit]=useState(24)
  const [saved,setSaved]=useState(()=>getList('favorites'))
  const [recent,setRecent]=useState(()=>getList('recent'))
  const [notice,setNotice]=useState('')
  const [extra,setExtra]=useState<School[]>([])
  const [checking,setChecking]=useState('')
  const matches=useMemo(()=>mode==='search'?search(query,level):[],[mode,query,level])
  const empty=!query.trim()&&level==='전체'
  const list=mode==='saved'?saved:empty?recent:matches.length?matches:extra
  const select=(s:School)=>{save('recent',[s,...recent.filter(row=>row.id!==s.id)].slice(0,6));choose(s)}
  function save(key:string,rows:School[]){
    if(key==='favorites')setSaved(rows);else setRecent(rows)
    try{localStorage.setItem(key,JSON.stringify(rows))}catch{setNotice('브라우저 저장 공간을 사용할 수 없어 창을 닫으면 목록이 사라져요.')}
  }
  const toggle=(s:School)=>save('favorites',saved.some(row=>row.id===s.id)?saved.filter(row=>row.id!==s.id):[s,...saved])
  useLayoutEffect(()=>{
    const el=dialog.current!
    el.showModal()
    document.body.style.overflow='hidden'
    return ()=>{el.close();document.body.style.overflow=''}
  },[])
  useLayoutEffect(()=>{
    const el=dialog.current!
    el.querySelector('.scroll-body')?.scrollTo({top:0,behavior:'instant'})
    const focus=el.querySelector<HTMLElement>(mode==='search'?'input':'h2')
    focus?.focus({preventScroll:true})
  },[mode])
  useEffect(()=>{
    setLimit(24);setExtra([]);setChecking('')
    if(mode!=='search'||matches.length||level!=='전체'||query.trim().length<2)return
    const ac=new AbortController()
    setChecking('나이스에서 학교 이름을 더 찾고 있어요…')
    const timer=setTimeout(()=>load<School[]>('extra?q='+encodeURIComponent(query.trim()),ac.signal)
      .then(rows=>{if(!ac.signal.aborted){setExtra(rows);setChecking('')}})
      .catch(()=>{if(!ac.signal.aborted)setChecking('추가 검색을 할 수 없어요. 학교 이름을 다시 입력해 주세요.')}),380)
    return ()=>{clearTimeout(timer);ac.abort()}
  },[matches.length,level,mode,query])
  return <dialog ref={dialog} aria-labelledby="modal-title" onCancel={e=>{e.preventDefault();open('')}} onClick={e=>{if(e.target===dialog.current)open('')}}>
    <div className="panel">
      <div className="panel-top">
        {mode==='detail'&&<button className="icon" aria-label="뒤로" onClick={()=>open(back||'search')}><ArrowLeft/></button>}
        <h2 id="modal-title" tabIndex={-1}>{labels[mode]}</h2>
        <button className="icon" aria-label="닫기" onClick={()=>open('')}><X/></button>
      </div>
      {notice&&<p role="alert">{notice}</p>}
      {mode==='search'&&<div className="find">
        <form className="field" onSubmit={e=>{e.preventDefault();if(query.trim()&&list[0])select(list[0])}}>
          <Search/><input aria-label="학교 이름 검색" name="query" autoComplete="off" value={query} maxLength={55} placeholder="학교 이름 또는 지역을 입력해 주세요" onChange={e=>setQuery(e.target.value)}/>
          {query&&<button type="button" aria-label="검색어 지우기" className="icon" onClick={()=>{setQuery('');dialog.current?.querySelector('input')?.focus()}}><X/></button>}
        </form>
        <div className="levels">{levels.map(l=><button key={l} aria-pressed={l===level} onClick={()=>setLevel(l)}>{l}</button>)}</div>
      </div>}
      <div className="scroll-body">
        {(mode==='search'||mode==='saved')&&<>
          <div className="list-label" aria-live="polite">{mode==='saved'?'이 브라우저에 저장한 학교':empty?'최근 본 학교':`검색 결과 ${list.length.toLocaleString('ko-KR')}개`}
            {empty&&recent.length>0&&mode==='search'&&<button onClick={()=>save('recent',[])}>기록 지우기</button>}
          </div>
          {!list.length&&<div className="empty">
            {mode==='saved'?<><Bookmark/>아직 관심 학교가 없어요.<button onClick={()=>open('search')}>학교 검색하기 <ChevronRight size={16}/></button></>:<><Radar/>{checking||(empty?'학교 이름을 입력하거나 위에서 학교급을 골라 보세요.':'일치하는 학교가 없어요. 학교 이름이나 학교급을 확인해 주세요.')}</>}
          </div>}
          {list.slice(0,limit).map(s=><div className="school-row" key={s.id}>
            <button onClick={()=>select(s)}>
              {s.id.startsWith('U')?<GraduationCap/>:<SchoolIcon/>}
              <span>{s.name}<small>{s.kind} · {s.address}</small></span><ChevronRight/>
            </button>
            {mode==='saved'&&<button aria-label={s.name+' 관심 해제'} className="icon marked" onClick={()=>toggle(s)}><Bookmark fill="currentColor"/></button>}
          </div>)}
          {list.length>limit&&<button className="more" onClick={()=>setLimit(n=>n+24)}>더 보기</button>}
        </>}
        {mode==='help'&&<Help/>}
        {mode==='detail'&&school&&<Detail key={school.id} school={school} marked={saved.some(row=>row.id===school.id)} toggle={()=>toggle(school)}/>}
      </div>
    </div>
  </dialog>
}

function Help(){
  return <div className="help">
    <h3>학교 찾기</h3><p>학교 이름이나 지역을 입력해 보세요. 같은 이름의 학교는 주소로 구분해요. 첫 화면에서 아래로 스크롤해 움직이는 학교 이름을 바로 선택할 수도 있어요.</p>
    <h3>학교별 소식</h3><p>학교를 선택하면 AI가 공개된 입학 정보와 재학생 공지를 찾아 요약해요. 같은 날 최대 6시간 동안 요약을 다시 사용해요. 학교가 공지를 공개하지 않거나 검색에 잡히지 않으면 누락될 수 있어요. 신청 기간과 자격은 꼭 원문에서 확인해 주세요.</p>
    <h3>관심 학교와 최근 기록</h3><p>책갈피로 저장한 관심 학교와 최근 본 학교는 이 브라우저에만 남아요. 관심 학교에서 책갈피를 다시 누르면 해제돼요.</p>
    <h3>학교 명단과 일정 출처</h3><p>전국 초·중·고 표준 명단과 대학·대학원 명단을 사용해요. 특수학교 등 명단에 없는 학교는 검색 결과가 없을 때 나이스에서 추가로 찾아요.</p>
    <a href={sources.school} target="_blank" rel="noreferrer">공공데이터포털 · 전국초중등학교위치표준데이터 <ExternalLink/></a>
    <a href={sources.uni} target="_blank" rel="noreferrer">대학알리미 · 대학명 검색 <ExternalLink/></a>
    <a href={sources.neis} target="_blank" rel="noreferrer">나이스 교육정보 개방 포털 · 학교기본정보와 학사일정 <ExternalLink/></a>
  </div>
}

function Detail({school:s,marked,toggle}:{school:School;marked:boolean;toggle:()=>void}){
  const [info,setInfo]=useState<Info>()
  const [report,setReport]=useState<Report>()
  const [failure,setFailure]=useState('')
  const [attempt,retry]=useState(0)
  const university=s.id.startsWith('U')
  useEffect(()=>{
    const ac=new AbortController()
    setFailure('')
    const timer=setTimeout(()=>{
      load<Info>('info/'+s.id,ac.signal).then(setInfo).catch(()=>{if(!ac.signal.aborted)setInfo({status:'error',events:[]})})
      load<Report>('report/'+s.id,ac.signal,'POST').then(setReport).catch(e=>{if(!ac.signal.aborted)setFailure(e.message)})
    },60)
    return ()=>{clearTimeout(timer);ac.abort()}
  },[s.id,attempt])
  const link=(term:string)=>'https://search.naver.com/search.naver?query='+encodeURIComponent(`${s.name} ${university?'':s.address.split(' ').slice(0,2).join(' ')} ${term}`)
  return <article>
    <div className="identity"><div><small>{s.sector} · {s.kind}</small><h3>{s.name}</h3></div>
      <button className={'icon heart '+(marked?'marked':'')} aria-label={marked?'관심 학교 해제':'관심 학교 저장'} aria-pressed={marked} onClick={toggle}><Bookmark fill={marked?'currentColor':'none'}/></button>
    </div>
    <div className="location"><MapPin/>{s.address}</div>
    <div className="contact">
      <a href={info?.website||link('홈페이지')} target="_blank" rel="noreferrer">{info?.website?'학교 홈페이지':'홈페이지 찾기'}<ArrowUpRight/></a>
      {info?.phone&&<a href={'tel:'+info.phone}><Phone/>{info.phone}</a>}
    </div>
    {!university&&<section className="schedule"><h4><CalendarDays/>다가오는 학사일정 <small>4주 이내</small></h4>
      {!info?<p>학사일정을 확인하고 있어요…</p>:<>
        {info.events.map(event=><div className="event" key={event.name+event.date}><time>{event.date}</time>{event.name}</div>)}
        {info.status==='error'?<p>일부 일정을 불러오지 못했어요. <button onClick={()=>retry(n=>n+1)}>다시 시도</button></p>:!info.events.length&&<p>나이스에서 확인할 수 있는 일정이 없어요.</p>}
        <a href={sources.neis} target="_blank" rel="noreferrer">나이스 교육정보 개방 포털 <ExternalLink/></a>
      </>}
    </section>}
    <section className="summary"><h4><Radar/>AI 정찰 요약 <small>{report?.date}</small></h4>
      {failure?<p role="alert">{failure} <button onClick={()=>retry(n=>n+1)}>다시 시도</button></p>:!report?<p className="loading" role="status">입학 안내와 학교 소식을 찾고 있어요…</p>:<>
        {(['입학','학교생활'] as const).map((type,i)=>{
          const items=report.items.filter(item=>item.type===type)
          const term=i?'행사 및 공지사항':'입학 정보'
          return <section key={type} className="topic"><h5>{term}</h5>
            {items.length?items.map((item,n)=><div className="news" key={n}><strong>{item.title}</strong><p>{item.body}</p><a href={item.url} target="_blank" rel="noreferrer">{item.source} <ExternalLink/></a></div>):<p>현재 공개 자료에서 확인하지 못했어요.</p>}
            {!items.length&&<a href={link(term)} target="_blank" rel="noreferrer">{term} 직접 검색 <ArrowUpRight/></a>}
          </section>
        })}
        <p className="caption">AI 요약에는 오류나 누락이 있을 수 있어요. 중요한 일정은 원문에서 확인해 주세요.</p>
      </>}
    </section>
    <p className="caption">학교 명단 출처 · <a href={university?sources.uni:s.id.startsWith('N')?sources.neis:sources.school} target="_blank" rel="noreferrer">{university?'대학알리미':s.id.startsWith('N')?'나이스':'공공데이터포털'} <ExternalLink/></a></p>
  </article>
}
