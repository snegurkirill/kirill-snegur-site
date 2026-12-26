import {motifs} from './geometry.js';
import {paint, dimensions, ratios} from './render.js';
import {setupExport} from './files.js';

const $ = id=>document.getElementById(id);
const art=$('art');
const workspace=document.querySelector('.workspace');
const key='te-outline-v1';
const defaults={
  motif:0, n:motifs[0].value, seed:0, density:58, thickness:2, variation:68, scale:100, angle:0,
  ink:'#2537ee', paper:'#f4f3ec', format:'1:1', time:0, speed:1
};
const fields={
  n:motifs[0],
  density:{name:'Плотность', min:12, max:100},
  thickness:{name:'Толщина', min:.4, max:5, step:.1},
  variation:{name:'Модуляция', min:0, max:100, unit:'%'},
  scale:{name:'Масштаб', min:40, max:180, unit:'%'},
  angle:{name:'Поворот', min:-180, max:180, unit:'°'}
};

let state={...defaults};
let playing=false;
const past=[], future=[];
let previous=null;

function save() {
  try {
    localStorage.setItem(key,JSON.stringify(state));
  } catch { /* Continue without storage in private sessions. */ }
}

function restore() {
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if (!data || !Number.isInteger(data.motif) || !motifs[data.motif] ||
        !Object.hasOwn(ratios,data.format) || ![.25,.5,1,2].includes(data.speed) ||
        ![data.ink,data.paper].every(c=>/^#[0-9a-f]{6}$/i.test(c)) ||
        !Number.isInteger(data.seed) || !Number.isFinite(data.time)) return;
    for (const [id,f] of Object.entries({...fields,n:motifs[data.motif]})) {
      if (!Number.isFinite(data[id]) || data[id]<f.min || data[id]>f.max ||
          (!f.step && !Number.isInteger(data[id]))) return;
    }
    for (const id of Object.keys(state)) state[id]=data[id];
  } catch { /* Start from the first composition. */ }
}

function updateHistory() {
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
}

function commit(changes) {
  const before=previous || state;
  previous=null;
  state={...state,...changes};
  if (!Object.keys(state).some(k=>before[k]!==state[k])) return;
  past.push({...before});
  if (past.length>80) past.shift();
  future.length=0;
  sync();
  save();
}

function historyStep(from,to) {
  if (!from.length) return;
  previous=null;
  to.push({...state});
  state=from.pop();
  sync();
  save();
}

function makeControls() {
  const palettes=[
    [defaults.ink,defaults.paper,'Ультрамарин'],
    ['#161616','#fcfcfc','Графит'],
    ['#ff431e','#ffebbc','Киноварь'],
    ['#ffb9cf','#53162c','Вишня'],
    ['#cffc69','#123d35','Хвоя'],
    ['#a4d5ff','#1a2052','Индиго']
  ];
  for (const [ink,paper,name] of palettes) {
    const button=document.createElement('button');
    button.title=name;
    button.setAttribute('aria-label',name);
    button.style.backgroundImage='linear-gradient(135deg,'+ink+' 49%,'+paper+' 51%)';
    button.onclick=()=>commit({ink,paper});
    $('palettes').append(button);
  }
  for (const format of Object.keys(ratios)) $('format').add(new Option(format,format));
  motifs.forEach(({name,value},i)=>{
    const button=document.createElement('button');
    button.setAttribute('aria-label',name);
    button.title=name;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=320;
    paint(canvas,{...defaults,motif:i,n:value,density:27,thickness:4,
      variation:43,ink:'#eaeaea',scale:84},true);
    button.append(canvas);
    button.onclick=()=>commit({motif:i,n:value,seed:0});
    $('motifs').append(button);
  });
  for (const id of Object.keys(fields)) {
    const label=document.createElement('label');
    label.htmlFor=id;
    const text=document.createElement('span');
    const output=document.createElement('output');
    const input=document.createElement('input');
    input.type='range';
    input.id=id;
    output.htmlFor.add(id);
    label.append(text,output,input);
    $('ranges').append(label);
  }
  for (const id of [...Object.keys(fields),'ink','paper']) {
    const input=$(id);
    input.oninput=()=>{
      previous ??= {...state};
      state[id]=input.type==='range' ? input.valueAsNumber : input.value;
      showValue(input);
      paint(art,state);
    };
    input.onchange=()=>commit({});
  }
}

function showValue(input) {
  const value=state[input.id];
  const output=document.querySelector('output[for="'+input.id+'"]');
  if (input.type==='range') {
    const fraction=(value-input.min)/(input.max-input.min);
    input.style.setProperty('--fill',fraction*100+'%');
    const num=input.id==='thickness' ? value.toFixed(1).replace('.',',') : value;
    output.textContent=num+(fields[input.id].unit || '');
  } else output.textContent=value.toUpperCase();
}

function sync() {
  fields.n=motifs[state.motif];
  for (const [id,field] of Object.entries(fields)) {
    const input=$(id);
    input.min=field.min;
    input.max=field.max;
    input.step=field.step||1;
    input.labels[0].querySelector('span').textContent=field.parameter || field.name;
    input.setAttribute('aria-label',field.parameter || field.name);
  }
  for (const id of [...Object.keys(fields),'ink','paper','speed','format']) {
    $(id).value=state[id];
    if ($(id).tagName==='INPUT') showValue($(id));
  }
  [...$('motifs').children].forEach((el,i)=>el.setAttribute('aria-pressed',i===state.motif));
  art.setAttribute('aria-label','Иллюстрация «'+fields.n.name+'»');
  updateHistory();
  resize();
}

function resize() {
  const sheet=$('sheet');
  const size=Math.min(2400,Math.ceil(Math.max(sheet.clientHeight,sheet.clientWidth)*Math.max(2,devicePixelRatio)));
  const [width,height]=dimensions(state.format,size);
  if (art.width!==width || art.height!==height) {
    art.width=width;
    art.height=height;
  }
  paint(art,state);
}

let lastFrame=0, frame;
function animate(now) {
  if (!playing) return;
  if (now-lastFrame>=1000/60-1) {
    state.time=(state.time+Math.min(now-lastFrame,100)*state.speed/6000)%1;
    lastFrame=now;
    paint(art,state);
  }
  frame=requestAnimationFrame(animate);
}
function play(on) {
  if (playing===on) return;
  playing=on;
  $('play').setAttribute('aria-pressed',on);
  if (on) {
    lastFrame=performance.now();
    frame=requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(frame);
    save();
  }
}

function expand() {
  const large=workspace.classList.toggle('large');
  $('expand').setAttribute('aria-label',large?'Свернуть':'На весь экран');
  document.querySelectorAll('header,aside').forEach(el=>el.inert=large);
  $('expand').focus({preventScroll:true});
}

restore();
makeControls();
sync();
new ResizeObserver(resize).observe($('sheet'));
$('shuffle').onclick=()=>commit({
  seed:Math.floor(Math.random()*2147483647)+1,
  n:fields.n.min+Math.floor(Math.random()*(fields.n.max-fields.n.min+1)),
  density:30+Math.round(Math.random()*48),
  variation:25+Math.round(Math.random()*70)
});
$('reset').onclick=()=>commit({...defaults,motif:state.motif,n:fields.n.value,format:state.format});
$('swap').onclick=()=>commit({ink:state.paper,paper:state.ink});
$('undo').onclick=()=>historyStep(past,future);
$('redo').onclick=()=>historyStep(future,past);
$('format').onchange=e=>commit({format:e.target.value});
$('speed').onchange=e=>commit({speed:Number(e.target.value)});
$('play').setAttribute('aria-pressed',false);
$('play').onclick=()=>play(!playing);
$('expand').onclick=art.onclick=expand;
setupExport(()=>{
  play(false);
  return {...state};
});
window.addEventListener('pagehide',save);
document.addEventListener('keydown',e=>{
  if (document.querySelector('dialog').open) return;
  if (e.key==='Escape' && workspace.classList.contains('large')) expand();
  if (e.ctrlKey || e.metaKey) {
    if (e.code==='KeyZ') {
      e.preventDefault();
      $(e.shiftKey?'redo':'undo').click();
    }
    if (e.code==='KeyE') {
      e.preventDefault();
      $('export').click();
    }
  } else if (e.code==='Space' && !e.target.closest('button,input,select')) {
    e.preventDefault();
    if (!e.repeat) play(!playing);
  }
});
