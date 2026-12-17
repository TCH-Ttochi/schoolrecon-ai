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
export type Info = {website?:string;phone?:string;events:{date:string;name:string}[];status:'ok'|'empty'|'error'|'university'}
export type Article = {type:'입학'|'학교생활';title:string;body:string;url:string;source:string}
export type Report = {items:Article[];date:string}
