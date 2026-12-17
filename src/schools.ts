import records from './catalog.json'

export type School = {id:string; name:string; kind:string; address:string; sector:string}
export const schools: School[] = Object.entries(records).map(([id,[name,kind,address,sector]])=>({id,name,kind,address,sector}))
export const byId = new Map(schools.map(item=>[item.id,item]))
export const levels = ['전체','초등학교','중학교','고등학교','대학교','대학원']
const clean = (text:string)=>text.toLowerCase().replace(/[\s·.()\-]/g,'')
const index = schools.map(s=>({s, name:clean(s.name),address:clean(s.address),level:s.kind.includes('대학원')?'대학원':s.id.startsWith('U')?'대학교':s.kind}))
export function search(query:string,level:string) {
  if(!query.trim()&&level==='전체')return []
  const words = query.toLowerCase().trim().split(/\s+/).map(clean)
  const term = clean(query)
  return index.filter(x=>(level==='전체'||x.level===level) && (x.name.includes(term)||words.every(word=>x.name.includes(word)||x.address.includes(word))))
    .map(({s,name})=>({s,score:name===term?0:name.startsWith(term)?1:name.includes(term)?2:3}))
    .sort((a,b)=>a.score-b.score||a.s.name.length-b.s.name.length).map(x=>x.s)
}
export type Meal = {date:string;menu:string[];calories:string}
export type Notice = {date:string;title:string;url:string}
export type Info = {
  website?:string;phone?:string;profile?:string[];meals?:Meal[]
  notices?:Notice[]
  events:{date:string;name:string;detail?:string}[]
  status:'ok'|'empty'|'error'|'university'
}
export const topics=['입학·전형','교육·진로','학사·행사','장학·지원'] as const
export type Topic=typeof topics[number]
export type Group='entry'|'student'
export type Article = {
  type:Topic; title:string; body:string; url:string; source:string
  audience?:string; dateText?:string; deadline?:string; action?:string; historical?:boolean
}
export type Report = {items:Article[];date:string;sourceCount:number;partial:boolean}
