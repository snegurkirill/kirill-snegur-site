'use strict';
const $=s=>document.querySelector(s);
const id=s=>document.getElementById(s);
const limit=(v,min,max)=>Math.max(min,Math.min(v,max));
const dialog=$('dialog'),popup=id('menu');
const images=new Map(),undo=[],redo=[];
let project,store,index=-1,grid=false,regions=[],thumbnailNodes=[],galleryScroll=0;
let changeKey='',lastEdit=0,revision=0,saveTimer,noticeTimer,exporting=false;

function notice(message) {
  id('notice').textContent=message;
  id('notice').showPopover();
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>id('notice').hidePopover(),3300);
}
function button(label,title,action,cls='') {
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.title=title;b.className=cls;
  b.setAttribute('aria-label',title);
  b.onclick=action;
  return b;
}
function menu(anchor,items) {
  popup.replaceChildren();
  for (const [label,action,shortcut] of items) {
    const b=button(label,label,()=>{popup.hidePopover();action()},label.startsWith('Удалить')?'danger':'');
    if (shortcut) {
      const k=document.createElement('kbd');k.textContent=shortcut;b.append(k);
    }
    b.disabled=!action;
    popup.append(b);
  }
  popup.showPopover();
  const r=anchor.getBoundingClientRect();
  popup.style.left=limit(r.left+(r.width-popup.offsetWidth)/2,8,innerWidth-popup.offsetWidth-8)+'px';
  const y=r.bottom+5+popup.offsetHeight>innerHeight?r.top-popup.offsetHeight-5:r.bottom+5;
  popup.style.top=limit(y,8,innerHeight-popup.offsetHeight-8)+'px';
  popup.querySelector('button:enabled')?.focus({preventScroll:true});
}
function modal(title,markup,ok,action) {
  $('dialog h2').textContent=title;
  id('fields').innerHTML=markup;
  id('confirm').textContent=ok;
  dialog.returnValue='';
  dialog.onclose=()=>{if(dialog.returnValue==='confirm') action()};
  dialog.showModal();
}
function load(src) {
  const url=Cards.url(src);
  if (!images.has(url)) {
    const img=new Image();
    img.src=url;images.set(url,img);
  }
  const img=images.get(url);
  return img.complete && img.naturalWidth?Promise.resolve(img):img.decode().then(()=>img);
}
const fonts=Promise.all(['400 20px "ONY One"','700 20px "ONY One"','400 45px Spectral','italic 400 40px Spectral',
  '400 40px "ONY Lavr"','700 40px "ONY Lavr"','700 40px Spectral','420 60px "Source Sans 3"','510 60px "Source Sans 3"']
  .map(font=>document.fonts.load(font,'АЯAz01'))).catch(()=>notice('Часть шрифтов недоступна'));
const current=()=>project.cards[index];
const snapshot=()=>({...project,cards:project.cards.map(Cards.clone),version:3});
function checkpoint(key='') {
  if (!key || key!==changeKey || Date.now()-lastEdit>850) {
    undo.push(snapshot());
    if (undo.length>60) undo.shift();
  }
  changeKey=key;lastEdit=Date.now();redo.length=0;
}
function save() {
  clearTimeout(saveTimer);saveTimer=null;
  if (!store) return;
  const version=revision;
  store.save(snapshot()).catch(()=>{
    if (revision===version) notice('Не удалось сохранить черновик. Скачайте проект через меню instagram.');
  });
}
function changed() {
  revision++;
  clearTimeout(saveTimer);saveTimer=setTimeout(save,300);
}
document.addEventListener('visibilitychange',()=>{if (document.hidden && saveTimer) save()});
window.addEventListener('pagehide',()=>{if (saveTimer) save()});
function historyStep(from,to) {
  if (!from.length) return;
  const el=document.activeElement,field=el.dataset.input,cursor=el.selectionStart;
  to.push(snapshot());project=from.pop();changeKey='';
  if (index>=project.cards.length) index=-1;
  render();changed();
  if (field) {
    const next=$('[data-input="'+field+'"]');
    next?.focus();next?.setSelectionRange(cursor,cursor);
  }
}
function edit(action,key='',full=true) {
  const c=current();
  checkpoint(key?index+'-'+key:'');
  if (c.original) {
    delete c.original;
    notice('Карточка переведена на новую вёрстку. Вернуть прежний вид можно через отмену.');
  }
  action(c);
  if (full) render();
  else paint(index);
  changed();
}
function paint(i) {
  const c=project.cards[i];
  const canvas=index===-1?thumbnailNodes[i]:index===i?id('canvas'):null;
  if (!canvas || !c) return;
  const imgs=c.photos.map(p=>images.get(Cards.url(p.src)));
  const areas=Canvas.paint(canvas,c,imgs,project.margin,i,project.cards.length,index!==-1 && grid);
  if (index===i) {
    regions=areas;
    canvas.classList.toggle('movable',!!regions.length);
    document.querySelectorAll('.thumb canvas').forEach((el,j)=>{
      if (imgs[j]?.naturalWidth) Canvas.thumb(el,imgs[j],c.photos[j]);
    });
  }
}
function prepare(c,i) {
  const waiting=c.photos.map(p=>load(p.src));
  paint(i);
  if (waiting.length) Promise.allSettled(waiting).then(results=>{
    if (project.cards[i]!==c) return;
    if (results.some(r=>r.status==='rejected')) notice('Не удалось открыть фото в карточке '+(i+1));
    paint(i);
  });
}
function render() {
  const live=new Set(project.cards.flatMap(c=>c.photos.map(p=>Cards.url(p.src))));
  for (const key of images.keys()) if (!live.has(key)) images.delete(key);
  id('name').textContent=project.name;
  id('export').hidden=!project.cards.length;
  id('overview').hidden=index!==-1;
  id('editor').hidden=index===-1;
  if (index===-1) {
    id('pictures').replaceChildren();id('copy').replaceChildren();
    renderGallery();
  } else {
    id('gallery').replaceChildren();thumbnailNodes=[];
    renderEditor();
  }
}
function openCard(i) {
  if (index===-1) galleryScroll=scrollY;
  index=i;changeKey='';
  render();scrollTo(0,0);
}
function closeCard() {
  index=-1;changeKey='';
  render();scrollTo(0,galleryScroll);
}
id('pagination').onclick=closeCard;
function insert(c,at=project.cards.length) {
  checkpoint();project.cards.splice(at,0,c);changed();
  openCard(at);
}
function removeCard(i) {
  checkpoint();project.cards.splice(i,1);changed();
  if (index!==-1) closeCard();else render();
  notice('Карточка удалена. Отменить можно в меню instagram.');
}
function moveCard(i,to) {
  if (i===to || to<0 || to>=project.cards.length) return;
  checkpoint();
  project.cards.splice(to,0,project.cards.splice(i,1)[0]);
  if (index!==-1) index=to;
  render();changed();
}
function cardActions(i) {
  return [
    ['Скачать PNG',()=>exportCards([i],'png')],
    ['Дублировать',()=>insert(Cards.clone(project.cards[i]),i+1)],
    ['Переместить раньше',i>0?()=>moveCard(i,i-1):null],
    ['Переместить позже',i<project.cards.length-1?()=>moveCard(i,i+1):null],
    ['Удалить карточку',()=>removeCard(i)]
  ];
}
let dragging=-1;
function renderGallery() {
  const gallery=id('gallery');
  gallery.replaceChildren();thumbnailNodes=[];
  project.cards.forEach((c,i)=>{
    const el=document.createElement('div');
    el.className='tile';el.draggable=true;el.dataset.index=i;
    const face=button('','Открыть карточку '+(i+1),()=>openCard(i),'face');
    const canvas=document.createElement('canvas');
    canvas.width=540;canvas.height=720;
    canvas.draggable=false;face.append(canvas);thumbnailNodes.push(canvas);
    const more=button('···','Действия с карточкой '+(i+1),()=>menu(more,cardActions(i)),'tileOptions');
    el.oncontextmenu=e=>{e.preventDefault();menu(more,cardActions(i))};
    el.ondragstart=e=>{
      dragging=i;e.dataTransfer.setData('text/plain',String(i+1));
      el.classList.add('dragging');
    };
    el.ondragend=()=>{dragging=-1;el.classList.remove('dragging');clearTarget()};
    el.append(face,more);gallery.append(el);
    prepare(c,i);
  });
  const add=button('','Добавить карточку',()=>insert(Cards.card(project.cards.length?'story':'cover')),'plus');
  add.id='add';gallery.append(add);
}
function selectField(items,value,title,action,cls='') {
  const wrap=document.createElement('div');
  wrap.className='choice '+cls;
  const select=document.createElement('select');
  select.setAttribute('aria-label',title);
  for (const [key,label] of Object.entries(items)) select.add(new Option(label,key));
  select.value=value;
  select.onchange=()=>action(select.value);
  wrap.append(select);
  return wrap;
}
function fit(field) {
  field.style.height='0px';
  field.style.height=field.scrollHeight+'px';
}
function input(value,label,key,onChange) {
  const field=document.createElement('textarea');
  field.rows=1;field.value=value;
  field.setAttribute('aria-label',label);
  field.dataset.input=key;
  field.oninput=()=>{
    onChange(field.value);
    fit(field);
  };
  return field;
}
function actions(el,i,key) {
  const list=current()[key];
  const shift=to=>edit(()=>list.splice(to,0,...list.splice(i,1)));
  const b=button('···','Действия с блоком',()=>menu(b,[
    ...(key==='photos'?[
      ['Заменить фото',()=>chooseFiles(i)],
      ['Приблизить',list[i].zoom<4?()=>edit(()=>list[i].zoom=Math.min(4,list[i].zoom+.25)):null],
      ['Отдалить',list[i].zoom>1?()=>edit(()=>list[i].zoom=Math.max(1,list[i].zoom-.25)):null],
      ['Сбросить кадр',()=>edit(()=>Object.assign(list[i],{x:.5,y:.5,zoom:1}))]
    ]:[]),
    ['Выше',i>0?()=>shift(i-1):null],['Ниже',i<list.length-1?()=>shift(i+1):null],
    ['Дублировать',()=>edit(()=>list.splice(i+1,0,{...list[i]}))],
    ['Удалить блок',()=>edit(()=>list.splice(i,1))]
  ]),'blockOptions');
  el.append(b);
}
function photoBlock(p,i) {
  const el=document.createElement('div');
  el.className='input photo';el.dataset.photo=i;
  const name=document.createElement('div');name.className='photoName';
  const thumb=button('','Заменить фото '+(i+1),()=>chooseFiles(i),'thumb');
  const img=document.createElement('canvas');img.width=img.height=100;thumb.append(img);
  name.append(thumb,selectField(Cards.modes,p.mode,'Размещение фото '+(i+1),mode=>edit(()=>p.mode=mode)));
  function resize(value) {
    measureText.font=getComputedStyle(el).fontSize+' "ONY One"';
    el.style.width=Math.max(142,Math.ceil(Math.max(...value.split('\n').map(line=>measureText.measureText(line).width)))+26)+'px';
  }
  const key='caption'+i;
  const field=input(p.caption,'Подпись к фото '+(i+1),key,v=>{
    edit(()=>p.caption=v,key,false);resize(v);
  });
  field.placeholder='Добавить подпись ...';
  el.append(name,field);actions(el,i,'photos');
  id('pictures').append(el);
  resize(p.caption);
}
const measureText=document.createElement('canvas').getContext('2d');
function textBlock(t,i) {
  const el=document.createElement('div');
  el.className='input text';
  const key='text'+i;
  const field=input(t.value,'Текст '+(i+1),key,v=>edit(()=>t.value=v,key,false));
  field.placeholder='Добавить текст ...';
  el.append(field,selectField(Cards.roles,t.type,'Тип текста '+(i+1),kind=>edit(()=>t.type=kind)));
  actions(el,i,'texts');id('copy').append(el);
}
function layout(key) {
  if (current().layout===key && !current().original) return;
  edit(c=>{
    c.layout=key;
    for (const p of c.photos) p.mode=Cards.background(key)?'background':'grid';
  });
}
id('type').onchange=e=>layout(e.target.value==='cover'?'cover':'story');
function renderEditor() {
  const c=current(),group=Cards.group(c.layout);
  id('type').value=group;
  id('variants').replaceChildren();
  for (const [key,name] of Object.entries(Cards.layouts[group])) {
    const b=button('',name,()=>layout(key));
    b.dataset.layout=key;b.setAttribute('aria-pressed',c.layout===key);
    const diagram=document.createElement('canvas');
    diagram.width=216;diagram.height=288;
    Canvas.diagram(diagram,key,c.layout===key);
    b.append(diagram);id('variants').append(b);
  }
  id('pictures').replaceChildren();id('copy').replaceChildren();
  c.photos.forEach(photoBlock);
  c.texts.forEach(textBlock);
  document.querySelectorAll('.input textarea').forEach(fit);
  id('footer').setAttribute('aria-checked',c.footer);
  id('grid').setAttribute('aria-checked',grid);
  const count=project.cards.length;
  id('pagination').textContent=count>40?(index+1)+' / '+count:
    ['.'.repeat(index),String(index+1),'.'.repeat(count-index-1)].filter(Boolean).join(' ');
  id('pagination').setAttribute('aria-label','Карточка '+(index+1)+' из '+count+'. Вернуться в галерею');
  prepare(c,index);
}
id('addText').onclick=()=>{
  edit(c=>{
    const lead=Cards.group(c.layout)==='cover'?'heading':['quote','center','frame'].includes(c.layout)?'quote':'body';
    c.texts.push(Cards.text('',!c.texts.length || c.layout==='names'?lead:'body'));
  });
  $('#copy .text:last-child textarea').focus();
};
id('footer').onclick=()=>edit(c=>c.footer=!c.footer);
id('grid').onclick=()=>{
  grid=!grid;
  id('grid').setAttribute('aria-checked',grid);
  paint(index);
};
new ResizeObserver(()=>document.querySelectorAll('.input textarea').forEach(fit)).observe(id('copy'));
window.addEventListener('resize',()=>document.querySelectorAll('.input textarea').forEach(fit));

const large=id('canvas');
large.onpointerdown=e=>{
  if (e.button!==0) return;
  const scale=1080/large.clientWidth,x=e.offsetX*scale,y=e.offsetY*scale;
  const region=regions.findLast(r=>x>=r.x && x<=r.x+r.w && y>=r.y && y<=r.y+r.h);
  if (!region || (!region.dx && !region.dy)) return;
  const c=current(),p=c.photos[region.index],anchor={...p};
  let active=false;
  large.setPointerCapture(e.pointerId);
  large.onpointermove=move=>{
    if (current()!==c) return;
    if (!active) checkpoint();
    active=true;
    if (region.dx>.01) p.x=limit(anchor.x-(move.clientX-e.clientX)*scale/region.dx,0,1);
    if (region.dy>.01) p.y=limit(anchor.y-(move.clientY-e.clientY)*scale/region.dy,0,1);
    paint(index);changed();
  };
  large.onlostpointercapture=()=>large.onpointermove=null;
};

let replacement=-1;
function chooseFiles(at=-1) {
  replacement=at;id('files').multiple=at<0;id('files').click();
}
id('addPhoto').onclick=()=>chooseFiles();
id('import').onclick=()=>chooseFiles();
id('files').onchange=e=>{
  importFiles([...e.target.files],replacement);e.target.value='';
};
async function importFiles(files,at=-1) {
  const dest=current(),incoming=[];
  for (const file of files) {
    try {incoming.push(await Files.importPhoto(file))}
    catch {notice('Фото не открылось. Поддерживаются JPEG, PNG, GIF, WebP и AVIF.')}
  }
  if (!incoming.length) return;
  if (dest && project.cards.includes(dest)) {
    checkpoint();
    if (dest.original) {
      delete dest.original;
      notice('Карточка переведена на новую вёрстку. Вернуть прежний вид можно через отмену.');
    }
    if (at>=0 && dest.photos[at]) Object.assign(dest.photos[at],{src:incoming.shift(),x:.5,y:.5,zoom:1});
    for (const src of incoming) dest.photos.push(Cards.photo(src,Cards.background(dest.layout)?'background':'grid'));
  } else if (!dest) {
    checkpoint();
    for (const src of incoming) project.cards.push(Cards.card('feature',[Cards.photo(src,'background')],[],false));
  }
  changed();render();
  if (!dest) id('add')?.scrollIntoView({block:'nearest'});
}
document.addEventListener('paste',e=>{
  if (dialog.open || !e.clipboardData.files.length) return;
  e.preventDefault();importFiles([...e.clipboardData.files]);
});
function clearTarget() {document.querySelectorAll('.target,.over').forEach(el=>el.classList.remove('target','over'))}
document.addEventListener('dragover',e=>{
  if (dragging<0 && !e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();clearTarget();
  if (dragging>=0) e.target.closest('.tile')?.classList.add('target');
  else (e.target.closest('.photo')||id(index<0?'gallery':'preview')).classList.add('over');
});
document.addEventListener('dragleave',e=>{if (!e.relatedTarget) clearTarget()});
document.addEventListener('drop',e=>{
  clearTarget();
  if (dragging>=0) {
    e.preventDefault();
    const tile=e.target.closest('.tile');
    if (tile) moveCard(dragging,Number(tile.dataset.index));
    dragging=-1;
  } else if (e.dataTransfer.files.length) {
    e.preventDefault();
    importFiles([...e.dataTransfer.files],Number(e.target.closest('.photo')?.dataset.photo??-1));
  }
});

function backup() {
  Files.download(new Blob([JSON.stringify(snapshot())],{type:'application/json'}),project.name+'.json');
}
function replaceProject(next) {
  modal('Сменить проект?','<p>Текущий черновик в этом браузере будет заменён.</p><button id="backup" type="button">Скачать текущий проект</button>','Продолжить',()=>{
    checkpoint();project=next;index=-1;galleryScroll=0;grid=false;
    changed();render();scrollTo(0,0);
  });
  id('backup').onclick=backup;
}
id('restore').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if (!file) return;
  try {
    const next=Cards.read(JSON.parse(await file.text()));
    for (const card of next.cards) for (const p of card.photos) await load(p.src);
    replaceProject(next);
  } catch {notice('Не удалось открыть проект. Выберите JSON из редактора.')}
};
id('name').onclick=()=>{
  modal('Название проекта','<input required id="title" aria-label="Название" maxlength="160">','Сохранить',()=>{
    if (!id('title').value.trim()) return;
    checkpoint();project.name=id('title').value.trim();
    id('name').textContent=project.name;changed();
  });
  id('title').value=project.name;
  id('title').select();
};
async function exportCards(indices,format) {
  if (exporting || !indices.length) return;
  exporting=true;
  const copy=snapshot();
  try {
    await fonts;
    await Files.exportCards(copy,indices,format,load,(n,total)=>{
      id('project').textContent=n+' / '+total;
    });
    notice('Файл готов к скачиванию');
  } catch {notice('Не удалось собрать файл. Проверьте фотографии.')}
  finally {exporting=false;id('project').textContent='instagram'}
}
function exportDialog() {
  const count=project.cards.length;
  if (!count) return;
  modal('Экспорт','<p>1080 × 1440 px · без направляющих</p>'+
    '<label>Карточки<select id="scope"><option value="all">Все ('+count+')</option>'+
    (index!==-1?'<option value="one">Только '+(index+1)+'</option>':'')+'</select></label>'+
    '<label>Формат<select id="format"><option value="png">PNG</option><option value="jpg">JPEG</option></select></label>',
    'Скачать',()=>exportCards(id('scope').value==='one'?[index]:project.cards.map((_,i)=>i),id('format').value));
  id('scope').onchange=()=>id('confirm').textContent=count>1 && id('scope').value==='all'?'Скачать ZIP':'Скачать';
  id('scope').onchange();
}
id('export').onclick=exportDialog;
id('project').onclick=e=>menu(e.currentTarget,[
  ['Экспорт',project.cards.length?exportDialog:null,'Ctrl E'],
  ['Отменить',undo.length?()=>historyStep(undo,redo):null,'Ctrl Z'],
  ['Повторить',redo.length?()=>historyStep(redo,undo):null,'Ctrl ⇧ Z'],
  ...(index!==-1?cardActions(index):[]),
  ['Новый проект',()=>replaceProject({name:'Без названия',margin:100,cards:[Cards.card('cover')]})],
  ['Скачать проект',backup,'Ctrl S'],
  ['Открыть проект',()=>id('restore').click()],
  ['Поля и сетка',()=>{
    modal('Сетка проекта','<label>Сетка 6 × 6<select id="margin"><option value="50">Поля 50 · зазор 12</option><option value="100">Поля 100 · зазор 20</option></select></label>','Применить',()=>{
      checkpoint();project.margin=Number(id('margin').value);changed();render();
    });
    id('margin').value=project.margin;
  }],
  ['Вернуть пример',()=>replaceProject(Cards.sample())]
]);
document.addEventListener('keydown',e=>{
  if (dialog.open || popup.matches(':popover-open')) return;
  if (e.metaKey || e.ctrlKey) {
    const action={
      KeyZ:()=>e.shiftKey?historyStep(redo,undo):historyStep(undo,redo),
      KeyY:()=>historyStep(redo,undo),KeyS:backup,KeyE:exportDialog
    }[e.code];
    if (action) {e.preventDefault();action()}
    return;
  }
  if (index===-1) return;
  if (e.key==='Escape') closeCard();
  if (e.target.matches('textarea,input,select')) return;
  if (e.key==='ArrowLeft' && index>0) openCard(index-1);
  if (e.key==='ArrowRight' && index+1<project.cards.length) openCard(index+1);
});
async function start() {
  document.body.inert=true;
  try {
    store=await Files.readDraft();
    project=store.draft?Cards.read(store.draft):Cards.sample();
  } catch {
    const invalid=!!store;
    store=null;project=Cards.sample();
    notice(invalid?'Старый черновик не открылся. Чтобы его сохранить, автосохранение выключено.':'Автосохранение недоступно. Скачайте проект перед закрытием.');
  }
  await fonts;
  render();
  document.body.inert=false;
}
start();
