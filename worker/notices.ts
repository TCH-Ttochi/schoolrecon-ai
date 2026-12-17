import type { Notice } from '../src/schools'

function text(input:string){
  return input.replace(/<[^>]{0,500}>/g,' ').replace(/&nbsp;|\s+/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'“').trim()
}

// Only inspect the public homepage returned by the education directory.
export async function notices(home:string|undefined,school:string,today:string){
  if(!home||!URL.canParse(home))return []
  const origin=new URL(home)
  if(origin.port||origin.username||origin.password||!(/\.(es|ms|hs|sc|go|ed|school)\.kr$/i.test(origin.hostname)))return []
  origin.protocol='https:'
  const response=await fetch(origin.href,{headers:{accept:'text/html','accept-encoding':'identity'},redirect:'manual',signal:AbortSignal.timeout(6000)})
  const reader=response.body?.getReader()
  if(!response.ok||!reader||!response.headers.get('content-type')?.includes('text/html'))throw new Error(`Homepage unavailable: ${response.status}`)
  let html='',size=0
  const decoder=new TextDecoder()
  try{
    while(size<2100000){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.byteLength
      html+=decoder.decode(value,{stream:true})
    }
  }finally{await reader.cancel()}
  if(!html.includes(school))throw new Error(`School name missing (${size} bytes, ${response.headers.get('content-encoding')||'raw'})`)
  const posts=new Map<string,Notice>()
  for(const section of html.split(/<li\b/i)){
    const block=section.slice(0,2600).split(/<\/li>/i)[0]
    const anchor=block.match(/<a\s+([^>]{1,900})>([\s\S]{1,700}?)<\/a>/i)
    const stamp=block.match(/\b(20\d{2})[-./](\d{2})[-./](\d{2})\b/)
    if(!stamp||!anchor)continue
    const date=stamp.slice(1).join('-')
    if(date>today||Date.parse(today)-Date.parse(date)>1000*86400*60)continue
    const title=text(anchor[2]).replace(/\s*NEW\s*$/i,'')
    if(title.length<5||title.length>150||/채용|교직원|강사 모집|입찰|예산|결산|평가지표|회계|교원|전입 요청/.test(title))continue
    const seoul=anchor[1].match(/fnBoardPage_\d+\('([\w]+)',\s*'(\d+)',\s*'(\d+)'\)/)
    const path=seoul?`/${seoul[3]}/subMenu.do?bbsId=${seoul[1]}&nttId=${seoul[2]}`:anchor[1].match(/\bhref=["']([^"']+)/i)?.[1]?.replace(/&amp;/g,'&')
    if(!path||!URL.canParse(path,origin.href)||path.startsWith('#'))continue
    const url=new URL(path,origin)
    if(url.origin!==origin.origin||/jsessionid/i.test(url.href))continue
    posts.set(url.href,{title,date,url:url.href})
  }
  return [...posts.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12)
}
