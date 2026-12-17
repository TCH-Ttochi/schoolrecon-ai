import { memo, useMemo, useState } from 'react'
import { GraduationCap, School } from 'lucide-react'
import { schools, type School as Item } from './schools'

function background() {
  let seed = 37
  const random = () => (seed=seed*16807%2147483647)/2147483647
  return <svg className="stars" width="100%" height="100%">
    {Array.from({length:420},(_,i)=><circle key={i} cx={`${random()*100}%`} cy={`${random()*100}%`} r={random()**3*1.4+.3} opacity={random()*.6+.13} fill="#6db5ff"/>)}
    {Array.from({length:21},(_,i)=><svg key={i} x={`${random()*100}%`} y={`${random()*100}%`} width="10" height="10"><path d="M5 0v10M0 5h10" stroke="#5199e3" opacity=".5"/></svg>)}
  </svg>
}

const pins = [[20,32,1],[76,22,0],[84,63,1],[29,80,0]]
const dots = [[14,54],[37,16],[64,75],[50,91],[91,41],[26,63],[33,27],[67,42],[57,9],[10,25],[79,80],[61,60],[5,66]]
export const Radar = memo(function Radar(){
  return <div className="space" aria-hidden="true">
    {background()}
    <div className="radar">
      <svg className="rings" viewBox="0 0 1000 1000" fill="none" stroke="#3885db">
        <path d="M500 -300v1600M-700 500H1700" opacity=".24" strokeDasharray="5 6"/>
        {[155,245,332,412,438,550,675].map((r,i)=><circle key={r} cx="500" cy="500" r={r} opacity={[.28,.37,.42,.32,.2,.22,.14][i]} strokeDasharray={i===1?'3 5':undefined}/>)}
        {Array.from({length:360},(_,i)=><path key={i} d={`M500 86v-${i%15===0?18:i%5===0?11:5}`} transform={`rotate(${i} 500 500)`} strokeWidth={i%15===0?1.6:1} opacity={i%5===0?.83:.46}/>)}
        {[0,90,180,270].map(a=><path key={a} d="M495 58h10l-5 7Z" fill="#64bfff" stroke="none" transform={`rotate(${a} 500 500)`}/>)}
      </svg>
      <div className="scan"><div/></div>
      {dots.map(([x,y],i)=><i key={i} className={`blip b${i%3}`} style={{left:`${x}%`,top:`${y}%`}}/>)}
      {pins.map(([x,y,kind],i)=><div className={`beacon beacon-${i}`} key={i} style={{left:`${x}%`,top:`${y}%`}}>
        {kind?<School size="54%" strokeWidth={1.8}/>:<GraduationCap size="60%" strokeWidth={1.8}/>}</div>)}
    </div>
  </div>
})

export const SchoolBands = memo(function SchoolBands({pick,visible}:{pick:(s:Item)=>void;visible:boolean}) {
  const start = useMemo(()=>Math.floor(Math.random()*schools.length),[])
  const [cycles,advance]=useState([0,0,0,0,0,0])
  return <div className="bands" inert={!visible} aria-hidden={!visible}>
    {Array.from({length:6},(_,row)=><div className="rail" key={row}>
      <div className="belt" onAnimationIteration={()=>advance(old=>old.map((n,j)=>row===j?n+1:n))}>{[0,1].map(k=><div className="cluster" key={k}>
        {Array.from({length:12},(_,i)=>{
          const page=cycles[row]+(row%2?1-k:k)
          return schools[(start+(page*72+i*6+row)*367)%schools.length]
        }).map(s=>
          <button key={s.id} onClick={()=>pick(s)} tabIndex={-1} title={s.address}>{s.name}</button>)}
      </div>)}</div>
    </div>)}
  </div>
})
