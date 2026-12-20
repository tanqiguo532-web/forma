'use strict';
// A one-shot handoff in worker memory. No account cookies, file contents or
// shared text are forwarded by this worker or stored in the HTTP cache.
const inbox=new Map()
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='POST'||url.origin!==self.location.origin||url.pathname!==new URL('share-files',self.registration.scope).pathname)return
 const dest=new URL('./?tool=receive',self.registration.scope)
 const id=crypto.randomUUID()
 let finish
 const active=new Promise(resolve=>{finish=resolve})
 const timer=setTimeout(()=>{inbox.delete(id);finish()},90000)
 e.waitUntil(active)
 e.respondWith((async()=>{
  try{
   const form=await e.request.formData()
   const fs=form.getAll('files').filter(x=>x instanceof File&&(x.name||x.size))
   const text=['url','text','title'].map(k=>form.get(k)).filter(v=>typeof v==='string'&&v.trim())
   const message=[...new Set(text)].join('\n')
   if((!fs.length&&!message)||fs.length>60||fs.some(f=>!f.size||f.size>450*1048576)||!fs.length&&message.length>12000)throw Error()
   const cover=fs.length===1&&fs[0].type.startsWith('image/')&&message.length<=12000&&/(?:xhslink\.(?:com|cn)|xiaohongshu\.com|rednote\.com)\//i.test(message)
   inbox.set(id,{data:{files:fs,text:fs.length&&!cover?'':message},end(){clearTimeout(timer);finish()}})
   dest.hash='pickup='+id
  }catch{dest.hash='invalid';clearTimeout(timer);finish()}
  return Response.redirect(dest.href,303)
 })())
})
self.addEventListener('message',e=>{
 if(!e.source?.url?.startsWith(self.registration.scope)||e.origin!==self.location.origin||!e.ports.length||e.data?.type!=='pickup')return
 const key=e.data.key,entry=inbox.get(key)
 e.ports[0].postMessage(entry?.data||null)
 if(entry){inbox.delete(key);entry.end()}
})
