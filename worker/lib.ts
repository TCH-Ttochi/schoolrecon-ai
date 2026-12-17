import type { Context } from 'hono'

export type Bindings = { DB: D1Database; ASSETS: Fetcher; BAZE_API_BASE?: string; BAZE_API_KEY?: string }

export async function rateLimited(c: Context<{Bindings: Bindings}>, bucket:string, limit:number, seconds:number){
  const ip=c.req.header('cf-connecting-ip')??'local'
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip))
  const key=`${bucket}:${Array.from(new Uint8Array(hash)).join('.')}`
  const start=Math.floor(Date.now()/1000/seconds)*seconds
  const row=await c.env.DB.prepare(`INSERT INTO rate_limit(key,count,window_start) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window_start=excluded.window_start THEN count+1 ELSE 1 END,
    window_start=excluded.window_start RETURNING count`).bind(key,start).first<{count:number}>()
  return !row||row.count>limit
}
