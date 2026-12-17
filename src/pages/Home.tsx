import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, ChevronDown, ChevronUp, CircleHelp, Pause, Play, Search } from 'lucide-react'
import { Radar, SchoolBands } from '../Radar'
import { content } from '../content'
import { schools, type School } from '../schools'
import { SchoolDialog, type Mode } from '../SchoolDialog'

export default function Home(){
  const root = useRef<HTMLElement>(null)
  const [explore,setExplore] = useState(false)
  const [searchVisible,showSearch] = useState(false)
  const [paused,pause]=useState(false)
  const [query,setQuery] = useState('')
  const [selected,pick] = useState<School>()
  const [mode,open] = useState<Mode>('')
  const previous = useRef<Mode>('')
  const choose = useCallback((school:School)=>{previous.current=mode;pick(school);open('detail')},[mode])
  useEffect(()=>{
    const engine=(window as Window & {ScrollCraft?:{mount:(el:HTMLElement)=>{destroy:()=>void}}}).ScrollCraft?.mount(root.current!)
    const onScroll=()=>{
      showSearch(window.scrollY>innerHeight*.22)
      setExplore(window.scrollY>innerHeight*.51)
    }
    onScroll()
    window.addEventListener('scroll',onScroll,{passive:true})
    return ()=>{window.removeEventListener('scroll',onScroll);engine?.destroy()}
  },[])
  const top=()=>window.scrollTo({top:0})
  return <main ref={root} className={paused||mode?'paused':''}>
    <button className="skip" onClick={()=>open('search')}>학교 검색 바로가기</button>
    <section className="journey" data-sc-act="pin" data-sc-span="2.1">
      <div data-sc-stage="" className="sc-stage">
        <Radar/>
        <header>
          <button className="brand" onClick={top}><img width="38" height="38" src="/radar.svg" alt=""/>{content.title}</button>
          <nav>
            <button onClick={()=>open('saved')}><Bookmark/>관심 학교</button>
            <button onClick={()=>open('help')} aria-label="이용 안내"><CircleHelp/><span>이용 안내</span></button>
          </nav>
        </header>
        <div className="intro">
          <div className="status"><i/>전국 {schools.length.toLocaleString('ko-KR')}개 학교 탐색</div>
          <h1>학교 정찰 <span>AI</span></h1>
          <p>입학 정보부터 학교 행사까지, AI가 한눈에 정리해 드려요.</p>
        </div>
        <form className="main-search" inert={!searchVisible} aria-hidden={!searchVisible} onSubmit={e=>{e.preventDefault();open('search')}}>
          <Search aria-hidden="true"/>
          <input aria-label="학교 이름" name="school" placeholder="학교 이름을 입력해 주세요" autoComplete="off" value={query} onChange={e=>{setQuery(e.target.value);open('search')}} onClick={()=>open('search')}/>
          <button aria-label="학교 검색"><ArrowRight/></button>
        </form>
        {explore&&<button className="pause" onClick={()=>pause(!paused)} aria-label={paused?'학교 이름 흐름 재생':'학교 이름 흐름 일시정지'}>{paused?<Play/>:<Pause/>}</button>}
        <button className="browse" onClick={()=>explore?top():window.scrollTo({top:document.body.scrollHeight})}>
          {explore?<><ChevronUp/>처음으로</>:<>전국 학교 검색하기<ChevronDown/></>}
        </button>
        <SchoolBands visible={explore} pick={choose}/>
      </div>
    </section>
    {mode&&<SchoolDialog mode={mode} open={open} back={previous.current} school={selected} query={query} setQuery={setQuery} choose={choose}/>}
  </main>
}
