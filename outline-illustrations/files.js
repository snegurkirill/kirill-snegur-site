import {dimensions, paint, vector} from './render.js';

const $=id=>document.getElementById(id);

function download(blob,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

function record(canvas,state,signal) {
  const ms=6000/state.speed;
  const stream=canvas.captureStream(30);
  const chunks=[];
  return new Promise((resolve,reject)=>{
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:12000000});
    let frame;
    function stop() {
      cancelAnimationFrame(frame);
      if (recorder.state!=='inactive') recorder.stop();
    }
    recorder.ondataavailable=e=>chunks.push(e.data);
    recorder.onerror=()=>{stop();reject(new Error('Ошибка записи'))};
    recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));
    signal.addEventListener('abort',stop,{once:true});
    recorder.start();
    const start=performance.now();
    function tick() {
      const t=(performance.now()-start)/ms;
      if (t>=1) return stop();
      paint(canvas,{...state,time:state.time+t});
      $('details').textContent='Запись видео · '+Math.floor(100*t)+'%';
      frame=requestAnimationFrame(tick);
    }
    tick();
  }).finally(()=>stream.getTracks().forEach(track=>track.stop()));
}

export function setupExport(snapshot) {
  const dialog=document.querySelector('dialog');
  const type=$('type');
  const size=$('size');
  const transparent=$('transparent');
  const confirm=$('confirm');
  let state, job;
  if (!window.MediaRecorder?.isTypeSupported('video/webm') || !HTMLCanvasElement.prototype.captureStream)
    type.querySelector('[value=webm]').remove();

  function update() {
    const video=type.value==='webm';
    $('resolution').hidden=type.value!=='png';
    $('alpha').hidden=video;
    const dims=dimensions(state.format,video?1080:Number(size.value));
    const duration=(6/state.speed)+' с';
    $('details').textContent=type.value==='svg' ? 'Векторные линии текущего кадра' :
      dims.join(' × ')+' px'+(video?' · '+duration+' · один цикл':'');
  }
  $('export').onclick=()=>{
    state=snapshot();
    update();
    dialog.showModal();
  };
  type.onchange=size.onchange=update;
  $('cancel').onclick=()=>dialog.close();
  dialog.onclose=()=>job?.abort();
  confirm.onclick=async()=>{
    const ext=type.value;
    job=new AbortController();
    const {signal}=job;
    confirm.disabled=type.disabled=size.disabled=transparent.disabled=true;
    try {
      let blob;
      if (ext==='svg') {
        blob=new Blob([vector(state,transparent.checked)],{type:'image/svg+xml'});
      } else {
        const canvas=document.createElement('canvas');
        [canvas.width,canvas.height]=dimensions(state.format,ext==='png'?Number(size.value):1080);
        paint(canvas,state,ext==='png' && transparent.checked);
        blob=ext==='png' ? await new Promise(resolve=>canvas.toBlob(resolve)) : await record(canvas,state,signal);
      }
      if (signal.aborted) return;
      if (!blob?.size) throw new Error('Пустой файл');
      download(blob,`outline-${state.motif+1}-${state.seed}.${ext}`);
      dialog.close();
    } catch {
      $('details').textContent='Не удалось создать файл. Попробуйте другой формат.';
    } finally {
      confirm.disabled=type.disabled=size.disabled=transparent.disabled=false;
      job=null;
    }
  };
}
