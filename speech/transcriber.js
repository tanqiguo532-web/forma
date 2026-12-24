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
  // Stream each shard into its final offset. A retry overwrites only its own
  // range. Verify the assembled bytes before using them for transcription.
  const span=8388608, count=Math.ceil(modelSize/span)
  const parts=Array(count).fill(0), retries=new Set()
  let last=-1
  function progress(){
    const loaded=parts.reduce((n,x)=>n+x,0)
    const pct=Math.floor(loaded*100/modelSize)
    if(pct===last)return
    last=pct
    const prefix=retries.size?'重试下载语音模型':'加载语音模型'
    const fmt=n=>(n/1048576).toFixed(1)
    send({load:.12+.78*loaded/modelSize,hint:prefix+' '+fmt(loaded)+' / '+fmt(modelSize)+' MB'})
  }
  async function getPart(i){
    const offset=i*span,length=Math.min(span,modelSize-offset)
    const url=new URL('./weights'+i+'.bin',import.meta.url)
    for(let attempt=0;attempt<2;attempt++){
      const controller=new AbortController()
      let timer,reader,n=0
      const clock=()=>{clearTimeout(timer); timer=setTimeout(()=>controller.abort(),85000)}
      function accept(chunk){
        if(n+chunk.length>length)throw Error('size')
        model.set(chunk,offset+n)
        n+=chunk.length
        parts[i]=n
        progress()
      }
      try{
        clock()
        const r=await fetch(url,{cache:attempt?'reload':'force-cache',credentials:'same-origin',signal:controller.signal})
        if(r.status!==200||r.headers.has('content-range'))throw Error('response')
        if(r.body&&typeof r.body.getReader==='function'){
          reader=r.body.getReader()
          for(;;){
            const chunk=await reader.read()
            if(chunk.done)break
            clock();accept(chunk.value)
          }
        }else accept(new Uint8Array(await r.arrayBuffer()))
        if(n!==length)throw Error('incomplete')
        retries.delete(i)
        return
      }catch{
        controller.abort()
        if(attempt===1)throw Error('语音模型下载中断。请检查网络后重试，已下载的完整分片会优先从本机缓存读取。')
        parts[i]=0;retries.add(i);last=-1;progress()
      }finally{clearTimeout(timer);reader?.releaseLock()}
    }
  }
  progress()
  await Promise.all(parts.map((_,i)=>getPart(i)))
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
