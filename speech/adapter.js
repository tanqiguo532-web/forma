/* Qingzhuan. Browser-only Whisper ASR. All audio stays in the tab. */
(() => {
  'use strict';
  const source = document.currentScript && document.currentScript.src;
  const base = new URL('.', source || new URL('./speech/adapter.js', document.baseURI));
  const rate = 16000;
  // Split long recordings near a quiet moment, never in an arbitrary fixed frame.
  function boundary(pcm, from) {
    let end = from + rate * 90;
    if (end + rate * 3 >= pcm.length) return pcm.length;
    let best = Infinity, cut = end;
    for (let i = end; i >= end - rate * 8; i -= 320) {
      let power = 0;
      for (let j = i - 1200; j < i + 1200; j += 8) power += pcm[j] * pcm[j];
      if (power < best) { best = power; cut = i; }
      if (best < 0.00001) break;
    }
    return cut;
  }
  window.transcribePCM = function transcribePCM(pcm, language='zh', onProgress, signal) {
    return new Promise((resolve, reject) => {
      if (!(pcm instanceof Float32Array) || !pcm.length) throw new Error('未找到有效的音轨。');
      const aborted = () => new DOMException('已取消转写', 'AbortError');
      if (signal && signal.aborted) throw aborted();
      const worker = new Worker(new URL('transcriber.js',base),{type:'module', name:'qingzhuan-asr'});
      let ended = false, from = 0, to = 0, progress = 0;
      const result = [];
      const cancel = () => finish(aborted());
      function finish(err) {
        if (ended) return;
        ended = true;
        if (signal) signal.removeEventListener('abort', cancel);
        worker.terminate();
        if (err) reject(err); else resolve(result);
      }
      function update(value,label) {
        if (ended) return;
        progress = Math.max(progress,Math.min(1,value));
        try { if (onProgress) onProgress(progress, label); } catch (_) {}
      }
      function sendNext() {
        to = boundary(pcm, from);
        const part = pcm.slice(from,to);
        worker.postMessage({samples:part,language}, [part.buffer]);
      }
      if (signal) signal.addEventListener('abort', cancel, {once:true});
      worker.onerror = e => {
        finish(new Error('浏览器无法启动离线转写。请检查可用内存并使用新版浏览器。' + (e.message ? ' ' + e.message : '')));
      };
      worker.onmessageerror = () => finish(new Error('读取转写结果失败，请重试。'));
      worker.onmessage = ({data}) => {
        if (ended) return;
        try {
          if (data.error) return finish(new Error(data.error));
          if (data.load != null) return update(.24 * data.load,data.hint);
          if (data.ready) { update(.24, '正在识别语音'); sendNext(); return; }
          if (data.fraction != null) return update(.24+.75*(from + (to-from)*data.fraction)/pcm.length,'正在识别语音');
          if (data.segments) {
            // Clamp once more after adding the chunk offset. SRT millisecond rounding
            // must never move the final subtitle beyond the last PCM sample.
            const limitMs=Math.floor(to/16);
            for (const row of data.segments) {
              const startMs=Math.max(Math.floor(from/16),Math.round(from/16+1000*row.start));
              const endMs=Math.min(limitMs, Math.round(from/16+1000*row.end));
              if (endMs>startMs) result.push({start:startMs/1000,end:endMs/1000,text:row.text});
            }
            from = to;
            if (from < pcm.length) return sendNext();
            if (!result.length) return finish(new Error('没有识别到人声，请检查音轨或试着切换语言。'));
            update(1,'转写完成');
            finish();
          }
        } catch (e) { finish(e); }
      };
      update(.005,'加载本地转写引擎');
      if (!ended) worker.postMessage({init:true});
    });
  };
})();
