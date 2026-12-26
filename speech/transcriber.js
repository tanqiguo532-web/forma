import {configureWasm,loadWasmModule,initWhisper} from './index.js';
import moduleFactory from './whisper-node.js';
const modelSize=32152673;
let instance;
const send=data=>self.postMessage(data);
async function setup() {
  configureWasm({worker:false,threads:false,moduleFactory});
  const wasm=await loadWasmModule();
  send({load:.12,hint:'加载本地语音模型'});
  const model = new Uint8Array(modelSize);
  // Only the public model is cached. Each part has to match this release.
  const span=8388608, count=Math.ceil(modelSize/span), unit=524288
  const sums=[
    '9fa9f928ccde5905a787ba11f704f867e4ec7295194adbba636c915af5f5b69f',
    'edd6d25ee595e075facaa2185cda923e2b50ce826b1cf44b8fb240d3d54e2b52',
    '992dfb16321bf05dc39a8e2db4012d0b4e5e843f4ce0db471088d4852f0daccb',
    '9145cec216eba4889d670cdd8f08ca87f0689670dc31ca556ab2bc7f712eb400'
  ]
  const parts=Array(count).fill(0), retries=new Set()
  let last=-1, cache, next=0, lastByte=Date.now()
  try{if(self.crypto?.subtle)cache=await caches.open('forma-speech-818710568da3')}catch{}
  async function valid(bytes,i){
    if(!self.crypto?.subtle)return true
    const digest=await crypto.subtle.digest('SHA-256',bytes)
    return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===sums[i]
  }
  function progress(){
    const loaded=parts.reduce((n,x)=>n+x,0)
    const pct=Math.floor(loaded*100/modelSize)
    if(pct===last)return
    last=pct
    const prefix=retries.size?'续传语音模型':'加载语音模型'
    const fmt=n=>(n/1048576).toFixed(1)
    send({load:.12+.78*loaded/modelSize,hint:prefix+' '+fmt(loaded)+' / '+fmt(modelSize)+' MB'})
  }
  async function getPart(i){
    const offset=i*span,length=Math.min(span,modelSize-offset)
    const url=new URL('./weights'+i+'.bin',import.meta.url)
    const bytes=model.subarray(offset,offset+length)
    if(cache)try{
      const hit=await cache.match(url)
      if(hit){
        const saved=new Uint8Array(await hit.arrayBuffer())
        if(saved.length===length&&await valid(saved,i)){
          bytes.set(saved);parts[i]=length;progress();return
        }
        await cache.delete(url)
      }
    }catch{}
    // Small requests keep other downloads moving on slow multiplexed connections.
    // Never append a full 200 response at the resume offset.
    let size=unit, failures=0, badDigest=false, whole=false
    while(parts[i]<length){
      const start=parts[i], end=Math.min(length,start+size)-1
      const controller=new AbortController(), began=Date.now()
      let timer,reader,n=start,limit=end+1
      function clock(){
        clearTimeout(timer)
        timer=setTimeout(()=>{
          if(Date.now()-lastByte<30000 && Date.now()-began<180000)clock()
          else controller.abort()
        },45000)
      }
      function accept(chunk){
        if(n+chunk.length>limit)throw Error('size')
        bytes.set(chunk,n);n+=chunk.length;lastByte=Date.now()
        parts[i]=Math.max(n,parts[i]);progress();clock()
      }
      try{
        clock()
        const headers=whole?{}:{Range:'bytes='+start+'-'+end}
        const r=await fetch(url,{headers,cache:'no-store',credentials:'same-origin',signal:controller.signal})
        if(r.status===200&&!r.headers.has('content-range')){n=0;limit=length}
        else if(whole||r.status!==206||r.headers.get('content-range')!=='bytes '+start+'-'+end+'/'+length){
          if(r.status===206||r.status===416||r.status===400)whole=true
          throw Error('response')
        }
        if(r.body?.getReader){
          reader=r.body.getReader()
          for(;;){
            const chunk=await reader.read()
            if(chunk.done)break
            accept(chunk.value)
          }
        }else accept(new Uint8Array(await r.arrayBuffer()))
        if(n!==limit)throw Error('incomplete')
        if(n===length&&!await valid(bytes,i)){
          parts[i]=0
          if(badDigest)throw Error('checksum')
          badDigest=true;whole=true;throw Error('corrupt')
        }
        size=Date.now()-began<3000?Math.min(size*2,span):unit
        failures=0;retries.delete(i)
      }catch(e){
        controller.abort()
        if(e.message==='checksum')throw Error('语音模型校验未通过，请重新下载。')
        if(parts[i]===length)parts[i]=start
        if(++failures>=4)throw Error('语音模型下载中断。请检查网络后重试，已校验的分片会优先从本机缓存读取。')
        size=unit;retries.add(i);last=-1;progress()
        await new Promise(resolve=>setTimeout(resolve,500*failures))
      }finally{clearTimeout(timer);reader?.releaseLock()}
    }
    if(cache)try{await cache.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
  }
  async function consume(){while(next<count)await getPart(next++)}
  progress()
  await Promise.all([consume(),consume(),consume()])
  send({load:.91,hint:'校验语音模型'})
  if (self.crypto && crypto.subtle) {
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',model)),v=>v.toString(16).padStart(2,'0')).join('');
    if (digest!=='818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7') throw new Error('语音模型校验未通过，请清理本站缓存后重试。');
  }
  wasm.FS.writeFile('/tiny.bin',model,{canOwn:true});
  instance = await initWhisper({filePath:'/tiny.bin',worker:false,cacheModel:false,useGpu:false});
  wasm.FS.unlink('/tiny.bin');
  send({ready:true});
}
async function infer(samples,language) {
  const duration=samples.length/16000;
  let peak=0;
  for(let i=0;i<samples.length;i+=3) peak=Math.max(peak,Math.abs(samples[i]));
  if (peak<0.0005) return send({segments:[]});
  if (peak<.25) {
    const gain=Math.min(30,.8/peak);
    for(let i=0;i<samples.length;i++) samples[i]*=gain;
  }
  let input=samples;
  if (samples.length<24000) {input = new Float32Array(24000);input.set(samples);}
  const config={
    maxThreads:1, language:language||'auto',translate:false, maxContext:0,
    temperature:0,temperatureInc:0.2,suppressBlank:true,
    onProgress:p=>send({fraction:Math.min(1,Math.max(0,Number(p)/100))})
  };
  const output = await instance.transcribeData(input,config).promise;
  const segments=[];
  for(const s of output.segments||[]) {
    let text=(s.text||'').trim();
    if (!text || (s.noSpeechProb>.8 && s.avgLogprob<-1)) continue;
    const start=Math.max(0,Number(s.t0)/1000 || 0);
    const end=Math.min(duration,Math.max(start+.08, Number(s.t1)/1000 || duration));
    if (start<duration && end>start) segments.push({start,end,text});
  }
  send({segments});
}
self.onmessage=async({data})=>{
  try {
    if(data.init) await setup();
    else await infer(data.samples,data.language);
  } catch(e) {
    const why=e && e.message || String(e);
    send({error:/memory|out of bounds|aborted/i.test(why)?'转写内存不足，关闭其他应用后试试更短的文件。':why});
  }
};
