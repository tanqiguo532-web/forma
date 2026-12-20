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
  let loaded = 0;
  for (let i=0;i<4;i++) {
    const r=await fetch(new URL('./weights'+i+'.bin',import.meta.url),{cache:'force-cache',credentials:'same-origin'});
    if (!r.ok) throw new Error('转写模型加载失败，请检查网络后重试。');
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.byteLength!==Math.min(8388608,modelSize-loaded)) throw new Error('转写模型分片不完整，请刷新页面后重试。');
    model.set(bytes,loaded); loaded+=bytes.length;
    send({load:.12+.78*loaded/modelSize,hint:'加载本地语音模型'});
  }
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
