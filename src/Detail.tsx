import { useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, CalendarDays, ChevronRight, ExternalLink, MapPin, Megaphone, Phone, Radar, Utensils } from 'lucide-react'
import { topics, type Article, type Group, type Info, type Meal, type Report, type School, type Topic } from './schools'

const neis='https://open.neis.go.kr/'
const groups={entry:'입학·진로',student:'재학생 소식'}
const currentDay=()=>new Date(Date.now()+32400000).toISOString().slice(0,10)
const shortDate=(date:string)=>`${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일`

function useResource<T>(path:string,delay:number){
  const [data,set]=useState<T>()
  const [error,setError]=useState('')
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    if(!path)return
    const ac=new AbortController()
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch('/api/'+path,{signal:ac.signal,method:path.startsWith('report/')?'POST':'GET'})
        if(!r.ok)throw new Error(r.status===429?'요청이 많아요. 잠시 후 다시 시도해 주세요.':'자료를 불러오지 못했어요.')
        const result:T=await r.json()
        if(!ac.signal.aborted)set(result)
      }catch(e){if(!ac.signal.aborted)setError((e as Error).message)}
    },attempt?0:delay)
    return ()=>{clearTimeout(timer);ac.abort()}
  },[path,delay,attempt])
  return {data,error,reload:()=>{setError('');set(undefined);retry(n=>n+1)}}
}

function News({item}:{item:Article}){
  const days=item.deadline?Math.round((Date.parse(item.deadline)-Date.parse(currentDay()))/86400000):undefined
  return <div className="news">
    <div className="news-top"><strong>{item.title}</strong>
      {item.historical?<span>지난 전형 참고</span>:days!==undefined&&days>=0&&<span>{days===0?'오늘 마감':`마감 ${days}일 전`}</span>}
    </div>
    <p>{item.body}</p>
    <dl>{[['대상',item.audience],['일정',item.dateText||item.deadline],['준비·신청',item.action]].map(([label,value])=>value&&<div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <a href={item.url} target="_blank" rel="noreferrer" title={item.source}><span>원문 · {item.source}</span><ExternalLink/></a>
  </div>
}

function useExtra(school:School,index:number){
  const [active,start]=useState(false)
  const result=useResource<Report>(active?`report/${school.id}/${index<2?'entry':'student'}?focus=${index}`:'',0)
  return {...result,active,start}
}

function MoreResearch({extra,topic,external}:{extra:ReturnType<typeof useExtra>;topic:Topic;external:string}){
  const {active,start,data,error,reload}=extra
  return <div className="research-row">
    {!active?<button onClick={()=>start(true)}><Radar size={17}/>{topic} 더 찾기</button>
      :error?<button onClick={reload}>{topic} 다시 시도</button>
      :!data?<span role="status" className="loading">{topic} 자료를 더 찾고 있어요…</span>
      :<span>{topic} · 추가로 확인된 자료가 없어요.</span>}
    <a href={external} target="_blank" rel="noreferrer" aria-label={`${topic} 직접 검색`}>직접 검색 <ArrowUpRight/></a>
  </div>
}

function Meals({meals}:{meals:Meal[]}){
  const [index,select]=useState(0)
  const meal=meals[index]||meals[0]
  return <section className="lunch">
    <h4><Utensils/>학교 급식 <small>중식</small></h4>
    {meal?<>
      <div className="meal-dates">{meals.map((m,i)=><button key={m.date} aria-pressed={index===i} onClick={()=>select(i)}>{m.date===currentDay()?'오늘':shortDate(m.date)}</button>)}</div>
      <div className="menu"><strong>{shortDate(meal.date)} 점심</strong><small>{meal.calories}</small>
        <ul>{meal.menu.map((food,i)=><li key={i}>{food}</li>)}</ul>
        <p className="caption">괄호 속 번호는 알레르기 유발 식품 표시예요. 학교 식단표에서 확인해 주세요.</p>
      </div>
    </>:<p>앞으로 2주간 확인된 중식 메뉴가 없어요.</p>}
  </section>
}

function scheduleRanges(events:Info['events']){
  const ranges:(Info['events'][number]&{end:string})[]=[]
  const previous=new Map<string,(typeof ranges)[number]>()
  for(const e of events){
    const key=JSON.stringify([e.name,e.detail])
    const last=previous.get(key)
    if(last&&Date.parse(e.date)-Date.parse(last.end)===86400000){last.end=e.date;continue}
    const range={...e,end:e.date}
    ranges.push(range)
    previous.set(key,range)
  }
  return ranges
}

function Schedule({info,reload}:{info:Info;reload:()=>void}){
  const [expanded,expand]=useState(false)
  const ranges=scheduleRanges(info.events)
  return <section className="schedule">
    <h4><CalendarDays/>다가오는 학사일정 <small>6주 조회</small></h4>
    {ranges.slice(0,expanded?undefined:5).map(e=><div className="event" key={e.name+e.date}>
      <time dateTime={e.date}>{e.date}{e.end!==e.date&&<small>~ {e.end}</small>}</time><div>{e.name}{e.detail&&e.detail!==e.name&&<small>{e.detail}</small>}</div>
    </div>)}
    {ranges.length>5&&<button className="expand" onClick={()=>expand(!expanded)}>{expanded?'일정 접기':`일정 ${ranges.length}개 모두 보기`}</button>}
    {ranges.some(e=>e.end!==e.date)&&<p className="caption">여러 날에 걸친 일정은 조회 기간 안에서 확인된 날짜만 표시해요.</p>}
    {info.status==='error'?<p>일부 일정을 가져오지 못했어요. <button onClick={reload}>다시 시도</button></p>:!info.events.length&&<p>나이스에 공개된 일정이 없어요.</p>}
  </section>
}

export function Detail({school:s,marked,toggle}:{school:School;marked:boolean;toggle:()=>void}){
  const university=s.id.startsWith('U')
  const [tab,select]=useState<'all'|Group|'daily'>('all')
  const {data:info,error,reload}=useResource<Info>(university?'':`info/${s.id}`,50)
  const entry=useResource<Report>(`report/${s.id}/entry`,120)
  const student=useResource<Report>(`report/${s.id}/student`,1450)
  const extra=[useExtra(s,0),useExtra(s,1),useExtra(s,2),useExtra(s,3)]
  const reports={entry,student}
  const primary=info?.events.find(e=>!/(성탄절|신정|공휴일|석가탄신일|어린이날)/.test(e.name))??info?.events[0]
  const nextMeal=info?.meals?.[0]
  const relevant=(Object.keys(groups) as Group[]).filter(g=>tab==='all'||tab===g)
  const complete=relevant.every(g=>reports[g].data||reports[g].error)
  const reviews=[...relevant.map(g=>reports[g].data),...extra.map(({data},i)=>relevant.includes(i<2?'entry':'student')?data:undefined)]
  const articles=reviews.flatMap(r=>r?.items||[])
  const count=reviews.reduce((n,r)=>n+(r?.sourceCount||0),0)
  const missing=topics.filter((t,i)=>reports[i<2?'entry':'student'].data&&(tab==='all'||tab===(i<2?'entry':'student'))&&!articles.some(a=>a.type===t))
  const link=(term:string)=>'https://search.naver.com/search.naver?query='+encodeURIComponent(`${s.name} ${university?'':s.address.split(' ').slice(0,2).join(' ')} ${term}`)
  const hasInfo=!university&&(tab==='all'||tab==='daily')
  const showSchedule=hasInfo||(!university&&tab==='student')
  return <article className="detail">
    <div className="identity"><div><small>{[s.sector,s.kind,...(info?.profile||[])].filter(Boolean).join(' · ')}</small><h3>{s.name}</h3></div>
      <button className={'icon heart '+(marked?'marked':'')} aria-label={marked?'관심 학교 해제':'관심 학교 저장'} aria-pressed={marked} onClick={toggle}><Bookmark fill={marked?'currentColor':'none'}/></button>
    </div>
    <div className="location"><MapPin/>{s.address}</div>
    <div className="contact">
      <a href={info?.website||link('홈페이지')} target="_blank" rel="noreferrer">{info?.website?'학교 홈페이지':'홈페이지 찾기'}<ArrowUpRight/></a>
      {info?.phone&&<a href={'tel:'+info.phone}><Phone/>{info.phone}</a>}
    </div>
    <div className="report-tabs">
      <button aria-pressed={tab==='all'} onClick={()=>select('all')}>전체</button>
      <button aria-pressed={tab==='entry'} onClick={()=>select('entry')}>입학·진로</button>
      <button aria-pressed={tab==='student'} onClick={()=>select('student')}>재학생 소식</button>
      {!university&&<button aria-pressed={tab==='daily'} onClick={()=>select('daily')}>일정·급식</button>}
    </div>
    {tab==='all'&&(primary||nextMeal)&&<div className="glance">
      {primary&&<button onClick={()=>select('daily')}><CalendarDays/><span><small>학교 일정 · {shortDate(primary.date)}</small>{primary.name}</span><ChevronRight/></button>}
      {nextMeal&&<button onClick={()=>select('daily')}><Utensils/><span><small>{nextMeal.date===currentDay()?'오늘':shortDate(nextMeal.date)} 점심</small>{nextMeal.menu.slice(0,2).map(item=>item.replace(/\([^)]*\)|\*/g,'').trim()).join(', ')} 외</span><ChevronRight/></button>}
    </div>}
    {tab!=='daily'&&<section className="summary">
      <h4><Radar/>AI 정찰 보고서 <small>{count>0&&`검토 자료 ${count}건`}</small></h4>
      {!complete&&<div role="status" className="loading">{relevant.filter(g=>!reports[g].data&&!reports[g].error).map(g=>groups[g]).join(' 및 ')} 자료를 비교하고 있어요…</div>}
      {relevant.map(g=>{
        const result=reports[g]
        return (result.error||result.data?.partial)&&<p key={g} role="alert">{groups[g]} · {result.error||'일부 자료를 불러오지 못했어요.'} <button onClick={result.reload}>다시 시도</button></p>
      })}
      {topics.map(topic=>{
        const matches=articles.filter(a=>a.type===topic).sort((a,b)=>Number(a.historical)-Number(b.historical)||(a.deadline||'9999').localeCompare(b.deadline||'9999'))
        return matches.length>0&&<section className="topic" key={topic}><h5>{topic}</h5>{matches.map(item=><News key={item.title} item={item}/>)}</section>
      })}
      {complete&&missing.length>0&&<div className="missing"><p>다음 분야는 확인된 자료가 부족해요. 검색 범위를 넓혀 더 찾아볼 수 있어요.</p>{missing.map(t=><MoreResearch key={t} extra={extra[topics.indexOf(t)]} topic={t} external={link(t.replace('·',' '))}/>)}</div>}
      {articles.length>0&&<p className="caption">{entry.data?.date||student.data?.date} 기준 · AI가 정리한 내용이에요. 신청 전 학교 원문에서 일정과 조건을 확인해 주세요.</p>}
    </section>}
    {!university&&tab!=='entry'&&!!info?.notices?.length&&<section className="direct"><h4><Megaphone/>최근 학교 공지 <small>게시일 기준</small></h4>
      {info.notices.map(n=><a key={n.url} target="_blank" rel="noreferrer" href={n.url}><time>{n.date}</time><span>{n.title}</span><ExternalLink/></a>)}
    </section>}
    {showSchedule&&(error?<p>{error} <button onClick={reload}>다시 시도</button></p>:!info?<div className="loading" role="status">학사일정과 급식을 찾고 있어요…</div>:<>
      <Schedule info={info} reload={reload}/>{hasInfo&&<Meals meals={info.meals||[]}/>}
      <p className="caption">학사일정·급식 출처 · <a href={neis} target="_blank" rel="noreferrer">나이스 교육정보 개방 포털 <ExternalLink/></a></p>
    </>)}
    <p className="caption">학교 명단 출처 · <a href={university?'https://www.academyinfo.go.kr/index.do':s.id.startsWith('N')?neis:'https://www.data.go.kr/data/15021148/standard.do'} target="_blank" rel="noreferrer">{university?'대학알리미':s.id.startsWith('N')?'나이스':'공공데이터포털'} <ExternalLink/></a></p>
  </article>
}
