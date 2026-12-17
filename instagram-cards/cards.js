'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const id = key => document.getElementById(key);
const pad = n => String(n).padStart(2,'0');
const clamp = (n,min,max) => Math.min(Math.max(n,min),max);
const paths = {
  book:'M3 4h7v16H3zM14 5l5-1 3 15-5 1z',
  undo:'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2',
  redo:'m15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v2',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  check:'m4 12 5 5L20 6', down:'m6 9 6 6 6-6',
  plus:'M4 12h16M12 4v16', minus:'M4 12h16', close:'M5 5l14 14M19 5 5 19',
  image:'M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5ZM4 17l5-5 4 4 3-3 4 4M16.5 8.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0',
  expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  collapse:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  back:'M20 12H4m7-7-7 7 7 7',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
  alignLeft:'M3 5h18M3 10h12M3 15h18M3 20h9',
  alignCenter:'M3 5h18M6 10h12M3 15h18M7 20h10',
  alignRight:'M3 5h18M9 10h12M3 15h18M12 20h9',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  up:'M12 20V4m-6 6 6-6 6 6',lower:'M12 4v16m-6-6 6 6 6-6',
  edit:'M4 16 16 4l4 4L8 20H4zM14 6l4 4',
  folder:'M3 6V4h7l3 3h8v13H3z',
  more:'M4 12h.2M12 12h.2M20 12h.2',
  drag:'M8 5h.2M8 12h.2M8 19h.2M15 5h.2M15 12h.2M15 19h.2',
};
function icon(key) {
  const weight = key==='more' ? 3 : key==='drag' ? 2.5 : 1.75;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
all('[data-icon]').forEach(node=>node.outerHTML=icon(node.dataset.icon));
const blank = {
  title:'',body:'',src:'',layout:'text',size:100,ink:'#172019',paper:'#ffffff',align:'left',
  number:false,pattern:false,dim:46,scale:1,x:.5,y:.5
};
const samples = ['canyon','beach','river','valley'].map(name=>'photos/'+name+'.jpg');
function example() {
  const cards = [
    {title:'На север',body:'Путевые заметки из Исландии и Шотландии',layout:'cover',src:samples[0],ink:'#ffffff',dim:52,y:1},
    {title:'Здесь легко потерять чувство масштаба',layout:'quote',paper:'#d7e6bc',ink:'#233720',pattern:true,size:97},
    {title:'Чёрный песок',body:'У подножия Вестрахорна океан оставляет на песке тонкие белые линии.',layout:'bottom',src:samples[1],ink:'#ffffff',x:.48,dim:55},
    {title:'Между скалами',body:'Река вырезала в камне узкий каньон. Сверху она похожа на серебряную нить.',layout:'above',src:samples[2],paper:'#f8f6ed',y:.56},
    {title:'Остров Скай',body:'За один вечер здесь можно увидеть все четыре времени года.',layout:'top',src:samples[3],ink:'#ffffff',x:.21,dim:61},
    {title:'Хочется вернуться',layout:'end',paper:'#203526',ink:'#d9ebbf',pattern:true}
  ].map(card=>({...blank,number:true,...card}));
  return {name:'На север',cards};
}
let project, store, selected = -1, grid = false, columns = 0;
const mobile = matchMedia('(max-width:780px)');
const images = new Map();
const historyBack = [], historyForward = [];
let group = '', lastChange = 0, saveTimer, noticeTimer, revision = 0;
function notify(msg) {
  id('notice').textContent = msg;
  id('notice').showPopover();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(()=>id('notice').hidePopover(),3600);
}
function loadImage(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src,img);
  }
  const img = images.get(src);
  return img.complete && img.naturalWidth ? Promise.resolve(img) : img.decode().then(()=>img);
}
function copyCard(c) {
  return c.template ? {...c,parts:c.parts.map(p=>({...p})),ratio:[...c.ratio]} : {...c};
}
function snapshot() {
  return {name:project.name,cards:project.cards.map(copyCard)};
}
function checkpoint(key='') {
  if (!key || key!==group || Date.now()-lastChange>850) {
    historyBack.push(snapshot());
    if (historyBack.length>60) historyBack.shift();
  }
  lastChange=Date.now();
  group=key;
  historyForward.length=0;
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer=null;
  const version=revision;
  if (!store) return;
  store.save(project).then(()=>{
    if (version===revision) id('saved').textContent='Сохранено';
  }).catch(()=>{
    id('saved').textContent='Не сохранено';
    $('.status svg')?.remove();
    notify('Нет места для черновика. Скачайте проект через меню названия.');
  });
}
function changed() {
  id('undo').disabled=!historyBack.length;
  id('redo').disabled=!historyForward.length;
  if (!store) return;
  revision++;
  id('saved').textContent='Сохраняю…';
  clearTimeout(saveTimer);
  saveTimer=setTimeout(persist,350);
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && saveTimer) persist();
});
window.addEventListener('pagehide',()=>{if (saveTimer) persist()});
function travel(from,to) {
  if (!from.length) return;
  const focus=document.activeElement, field=focus.dataset.field;
  const index=Number(focus.closest('.entry')?.dataset.index);
  const position=focus.selectionStart;
  group='';
  to.push(snapshot());
  project=from.pop();
  if (selected>=project.cards.length) selected=-1;
  render();
  changed();
  const next=field && row(index)?.querySelector('[data-field="'+field+'"]');
  if (next) {
    next.focus();
    next.setSelectionRange(position,position);
  }
}
id('undo').onclick=()=>travel(historyBack,historyForward);
id('redo').onclick=()=>travel(historyForward,historyBack);
const row=i=>id('rows').children[i];
const tile=i=>id('tiles').children[i];
function draw(i) {
  const card=project.cards[i];
  const photo=images.get(card.src);
  const img=photo?.complete && photo.naturalWidth ? photo : null;
  const extra={secondary:images.get(card.secondary),avatar:images.get(card.avatar)};
  Art.paint(tile(i).querySelector('canvas'),card,i,project.cards.length,img,grid,extra);
  if (selected===i) {
    const result=Art.paint(id('large'),card,i,project.cards.length,img,grid,extra);
    if (result) showFit(card,result);
  }
}
function fitText(field) {
  if (!field.offsetWidth) return;
  field.style.height='0px';
  field.style.height=field.scrollHeight+'px';
}
function focusText(i) {
  switchTab('script');
  row(i).querySelector('textarea')?.focus();
  row(i).scrollIntoView({block:'nearest'});
}
function insert(cards,at=project.cards.length,focus=true) {
  checkpoint();
  project.cards.splice(at,0,...cards);
  selected=-1;
  render();
  changed();
  if (focus) focusText(at);
  else {
    row(at).scrollIntoView({block:'nearest'});
    tile(at).scrollIntoView({block:'nearest'});
  }
}
function add(at) {insert([emptyCard()],at)}
id('add').onclick=id('append').onclick=()=>add();
function move(i,to) {
  if (to===i) return;
  checkpoint();
  const active=project.cards[selected];
  project.cards.splice(to,0,project.cards.splice(i,1)[0]);
  selected=project.cards.indexOf(active);
  render();
  changed();
  row(to).scrollIntoView({block:'nearest'});
}
function remove(i) {
  checkpoint();
  project.cards.splice(i,1);
  if (!project.cards.length) project.cards.push(emptyCard());
  if (selected===i) selected=-1;
  else if (selected>i) selected--;
  render();
  changed();
  notify('Карточка удалена. Вернуть можно кнопкой «Отменить».');
}
function cardMenu(btn,i) {
  menu(btn,[
    ['edit','Настроить',()=>select(i)],
    ['book','Сменить шаблон',()=>openLibrary(i)],
    ['image',project.cards[i].src?'Заменить фото':'Добавить фото',()=>choose(i)],
    ...(project.cards[i].src ? [['close','Убрать фото',()=>setPhoto(i,'')]] : []),
    ['plus','Добавить после',()=>add(i+1)],
    ['copy','Дублировать',()=>insert([copyCard(project.cards[i])],i+1,false)],
    ...(i>0 ? [['up','Выше',()=>move(i,i-1)]] : []),
    ...(i<project.cards.length-1 ? [['lower','Ниже',()=>move(i,i+1)]] : []),
    ['download','Скачать PNG',()=>exportOne(i)],
    ['trash','Удалить',()=>remove(i)]
  ]);
}
function render() {
  const count=project.cards.length;
  $('#project span').textContent=project.name;
  id('count').textContent=count;
  id('rows').replaceChildren();
  id('tiles').replaceChildren();
  const used=new Set(project.cards.flatMap(Library.sources));
  for (const src of images.keys()) if (!used.has(src)) images.delete(src);
  project.cards.forEach((card,i)=>{
    const num=pad(i+1);
    const entry=document.createElement('article');
    entry.className='entry';
    entry.dataset.index=i;
    const options=`<button class="icon options" title="Действия с карточкой ${num}">${icon('more')}</button>`;
    entry.innerHTML=`
      <div class="handle" draggable="true" title="Перетащите для смены порядка">${icon('drag')}${num}</div>
      <div class="copy">
        <textarea rows="1" class="heading" data-field="heading" placeholder="Заголовок" aria-label="Заголовок ${num}"></textarea>
        <textarea rows="1" class="body" data-field="body" placeholder="Добавить текст" aria-label="Текст ${num}"></textarea>
      </div>
      <button class="thumb" title="${card.src?'Заменить':'Добавить'} фото ${num}"></button>${options}`;
    const thumb=entry.querySelector('.thumb');
    if (card.src) {
      const img=new Image();
      img.src=card.src;
      img.alt='';
      thumb.append(img);
      loadImage(card.src).then(()=>{
        if (project.cards[i]===card) draw(i);
      }).catch(()=>notify('Не удалось загрузить фото '+num));
    } else {
      thumb.classList.add('empty');
      thumb.innerHTML=icon('image');
    }
    thumb.onclick=()=>choose(i);
    entry.querySelector('.options').onclick=e=>cardMenu(e.currentTarget,i);
    if (card.template) {
      buildParts(entry,card,i);
      for (const src of [card.secondary,card.avatar]) {
        if (src) loadImage(src).then(()=>{if (project.cards[i]===card) draw(i)}).catch(()=>notify('Не удалось открыть фото'));
      }
    }
    entry.querySelectorAll('textarea').forEach(field=>{
      const key=field.dataset.field;
      if (!card.template) field.value=key==='heading'?card.title:card.body;
      field.onfocus=()=>{
        if (selected!==-1 && selected!==i) {selected=i; updateView()}
        tile(i).classList.add('active');
        if (selected===-1 && !mobile.matches) tile(i).scrollIntoView({block:'nearest'});
      };
      field.onblur=()=>tile(i)?.classList.remove('active');
      field.oninput=()=>{
        checkpoint(i+key);
        if (card.template) {
          card.parts[Number(field.dataset.part)][field.dataset.prop]=field.value;
          if (!card.ratio[1] && field.value) {
            card.ratio=[80,20,0];
            card.dim=42;
            if (selected===i) updateInspector(card);
          }
        }
        else card[key==='heading'?'title':'body']=field.value;
        fitText(field);
        draw(i);
        changed();
      };
      field.onkeydown=e=>{
        if (e.key!=='Enter' || e.isComposing) return;
        if (e.ctrlKey || e.metaKey) {e.preventDefault();add(i+1)}
        else if (field.classList.contains('heading') && !e.shiftKey) {
          const inputs=[...entry.querySelectorAll('textarea')];
          const next=inputs[inputs.indexOf(field)+1];
          if (next) {e.preventDefault();next.focus()}
        }
      };
    });
    id('rows').append(entry);
    const panel=document.createElement('div');
    panel.className='tile';
    panel.innerHTML=`<button class="art" aria-label="Настроить карточку ${num}"><canvas width="540" height="720"></canvas></button>
      <div class="tiles-foot">${num}${options}</div>`;
    panel.querySelector('.art').onclick=()=>select(i);
    panel.querySelector('.options').onclick=e=>cardMenu(e.currentTarget,i);
    id('tiles').append(panel);
    draw(i);
  });
  all('textarea').forEach(fitText);
  updateView();
}
function switchTab(tab) {
  document.body.classList.toggle('script-tab',tab==='script');
  all('[data-tab]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.tab===tab));
  if (tab==='script') all('textarea').forEach(fitText);
  else resize();
}
all('[data-tab]').forEach(btn=>btn.onclick=()=>switchTab(btn.dataset.tab));
function resize() {
  const view=id('overview'), tiles=id('tiles');
  if (!project || !view.clientWidth) return;
  const count=project.cards.length;
  const style=getComputedStyle(tiles), gap=parseFloat(style.columnGap);
  const available=view.clientWidth-2*parseFloat(getComputedStyle(view).paddingLeft);
  const minimum=mobile.matches ? 142 : 86;
  const maximum=Math.min(count,Math.max(1,Math.floor((available+gap)/(minimum+gap))));
  // Maximise thumbnail width subject to both the row and column limits.
  // At the minimum readable size, allow scrolling instead of clipping.
  const across=n=>(available+gap)/n-gap;
  function fitWidth(n) {
    const rows=Math.ceil(count/n);
    const h=(view.clientHeight-4-(rows-1)*parseFloat(style.rowGap))/rows;
    return Math.min(across(n),Math.floor((h-32)*.75));
  }
  let base=1;
  for (let n=2; n<=maximum; n++) {
    if (fitWidth(n)>fitWidth(base)) base=n;
  }
  if (count<=6 && !document.body.classList.contains('expanded')) base=Math.min(maximum,3);
  const cols=clamp(columns || base,1,maximum);
  const autoWidth=Math.max(minimum,fitWidth(base));
  const width=cols<base ? 580 : cols>base ? autoWidth*base/cols : autoWidth;
  tiles.style.maxWidth=(width*cols+(cols-1)*gap)+'px';
  id('tiles').style.gridTemplateColumns='repeat('+cols+', minmax(0,1fr))';
  id('fit').textContent=Math.round(100*base/cols)+'%';
  id('smaller').disabled=cols>=maximum;
  id('larger').disabled=cols<=1;
  id('smaller').onclick=()=>{columns=cols+1;resize()};
  id('larger').onclick=()=>{columns=cols-1;resize()};
}
id('fit').onclick=()=>{columns=0;resize()};
id('expand').onclick=()=>{
  const expanded=document.body.classList.toggle('expanded');
  id('expand').innerHTML=icon(expanded?'collapse':'expand');
  id('expand').title=expanded?'Свернуть галерею':'Развернуть галерею';
  columns=0;
  resize();
};
new ResizeObserver(resize).observe(id('overview'));
new ResizeObserver(()=>all('textarea').forEach(fitText)).observe(id('document'));
mobile.addEventListener('change',()=>{
  if (mobile.matches && document.body.classList.contains('expanded')) id('expand').click();
  columns=0;
  resize();
});
id('grid').onclick=()=>{
  grid=!grid;
  id('grid').setAttribute('aria-checked',grid);
  project.cards.forEach((card,i)=>draw(i));
};
function select(i,scroll=true) {
  selected=i;
  switchTab('gallery');
  updateView();
  if (scroll) row(i).scrollIntoView({block:'nearest'});
  id('studio').scrollTop=0;
}
function closeStudio() {
  const old=selected;
  selected=-1;
  updateView();
  tile(old)?.scrollIntoView({block:'nearest'});
}
id('done').onclick=id('back').onclick=closeStudio;
id('prev').onclick=()=>select(selected-1);
id('next').onclick=()=>select(selected+1);
function updateView() {
  const edit=selected>=0;
  for (const el of [id('studio'),id('pager'),id('done')]) el.hidden=!edit;
  for (const el of [id('overview'),$('#gallery h2'),$('.zoom'),id('expand')]) el.hidden=edit;
  all('.entry').forEach((el,i)=>el.classList.toggle('current',selected===i));
  if (!edit) {resize();return}
  id('prev').disabled=!selected;
  id('next').disabled=selected===project.cards.length-1;
  id('position').textContent=pad(selected+1)+' / '+pad(project.cards.length);
  const card=project.cards[selected];
  updateInspector(card);
  const photo=!!(card.src && (card.template?card.ratio[0]:Art.layouts[card.layout][1]));
  id('crop').hidden=!photo;
  id('large').classList.toggle('movable',photo);
  id('remove').hidden=!card.src;
  $('#photo span').textContent=card.src?'Заменить фото':'Добавить фото';
  id('base').hidden=(card.template?Editorial.bleed(card):Art.bleed(card.layout)) && photo;
  id('shade').hidden=!id('base').hidden;
  for (const key of ['size','scale','paper','ink','dim']) id(key).value=card[key];
  for (const key of ['pattern','number']) id(key).checked=card[key];
  for (const key of ['layout','align']) all('[data-'+key+']').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset[key]===card[key]));
  draw(selected);
}
function changeLayout(card,key) {
  if (Art.bleed(key)!==Art.bleed(card.layout)) {
    card.ink=Art.bleed(key)?'#ffffff':'#172019';
    card.paper=Art.bleed(key)?'#303531':'#f8f6ed';
  }
  if (key==='poster') card.dim=0;
  else if (card.layout==='poster') card.dim=blank.dim;
  card.layout=key;
  card.pattern=false;
  card.x=card.y=.5;
  card.scale=1;
}
for (const [key,[label,photo,text,position,size]] of Object.entries(Art.layouts)) {
  const button=document.createElement('button');
  button.title=label;
  button.dataset.layout=key;
  const y=text.y+(text.h-size-230)*({start:0,middle:.5,end:1})[position];
  const fill=Art.bleed(key)?'#fff':'#333';
  button.innerHTML=`<svg viewBox="0 0 1080 1440" aria-hidden="true">
    ${photo?`<rect x="${photo.x}" y="${photo.y}" width="${photo.w}" height="${photo.h}" fill="#aaa"/>`:''}
    <rect x="${text.x}" y="${y}" width="${text.w*.85}" height="${size*.85}" fill="${fill}"/>
    <path d="M${text.x} ${y+size+60}h${text.w}m-${text.w} 115h${text.w*.6}" stroke="${fill}" stroke-width="54"/></svg>`;
  button.onclick=()=>{
    const card=project.cards[selected];
    if (key===card.layout || card.template) return;
    checkpoint();
    changeLayout(card,key);
    if (photo && !card.src) notify('Добавьте фото или перетащите его на карточку');
    updateView();
    changed();
  };
  id('layouts').append(button);
}
all('[data-align]').forEach(btn=>btn.onclick=()=>{
  checkpoint();
  project.cards[selected].align=btn.dataset.align;
  updateView();
  changed();
});
all('#size,#scale,#dim,#ink,#paper,#number,#pattern').forEach(input=>input.oninput=()=>{
  const key=input.id;
  checkpoint(selected+key);
  project.cards[selected][key]=input.type==='checkbox'?input.checked:input.type==='range'?+input.value:input.value;
  draw(selected);
  changed();
});
const large=id('large');
large.onpointerdown=e=>{
  const card=project.cards[selected],image=images.get(card.src);
  if (!large.classList.contains('movable') || !image?.naturalWidth) return;
  const {extraX,extraY}=(card.template?Editorial:Art).crop(card,image);
  const zoom=1080/large.clientWidth, x=card.x, y=card.y;
  let active=false;
  large.setPointerCapture(e.pointerId);
  large.onpointermove=move=>{
    if (!active) checkpoint();
    active=true;
    if (extraX>.01) card.x=clamp(x-(move.clientX-e.clientX)*zoom/extraX,0,1);
    if (extraY>.01) card.y=clamp(y-(move.clientY-e.clientY)*zoom/extraY,0,1);
    draw(selected);
    changed();
  };
  large.onlostpointercapture=()=>large.onpointermove=null;
};

let target=-1;
function choose(i=-1) {
  target=i;
  id('files').multiple=i===-1;
  id('files').click();
}
id('import').onclick=()=>choose();
id('photo').onclick=()=>choose(selected);
id('remove').onclick=()=>setPhoto(selected,'');
function setPhoto(i,src) {
  const card=project.cards[i];
  checkpoint();
  if (card.template) {
    if (src && !card.ratio[0]) {
      card.flow='auto';card.ratio=[40,40,20];card.mark='none';
    }
  } else if (src && !Art.layouts[card.layout][1]) {
    const empty=!card.title && !card.body;
    changeLayout(card,empty?'poster':'bottom');
    if (empty) card.dim=0;
  }
  if (!src && !card.template) changeLayout(card,'text');
  Object.assign(card,{src,x:.5,y:.5,scale:1});
  render();
  changed();
}
async function importPhotos(files,index) {
  const dest=project.cards[index], added=[];
  let errors=0;
  for (const file of files) {
    try {added.push(await Files.importPhoto(file))}
    catch {errors++}
  }
  if (added.length && dest && project.cards.includes(dest)) setPhoto(project.cards.indexOf(dest),added.shift());
  if (added.length) insert(added.map(src=>({
    ...Library.apply('full',blank),src,dim:0,footer:'none'
  })),project.cards.length,false);
  if (errors) notify('Не удалось открыть часть фото. Выберите JPG, PNG, WebP, GIF или AVIF.');
}
id('files').onchange=e=>{
  importPhotos([...e.target.files],target);
  e.target.value='';
};
document.addEventListener('paste',e=>{
  if (!e.clipboardData.files.length) return;
  e.preventDefault();
  importPhotos([...e.clipboardData.files],Number(e.target.closest('.entry')?.dataset.index ?? selected));
});
const doc=id('document');
let dragged=-1;
doc.ondragstart=e=>{
  if (!e.target.closest('.handle')) return;
  const entry=e.target.closest('.entry');
  dragged=Number(entry.dataset.index);
  e.dataTransfer.setData('text/plain',String(dragged));
  entry.classList.add('dragging');
};
function clearDrag() {
  all('.drop-before,.drop-after,.over').forEach(el=>el.classList.remove('drop-before','drop-after','over'));
}
document.addEventListener('dragend',()=>{
  clearDrag();
  dragged=-1;
  $('.dragging')?.classList.remove('dragging');
});
function after(e,entry) {return e.clientY>entry.getBoundingClientRect().top+entry.offsetHeight/2}
document.addEventListener('dragover',e=>{
  if (dragged<0 && !e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  clearDrag();
  const entry=e.target.closest('.entry');
  if (dragged>=0) {
    if (entry) entry.classList.add(after(e,entry)?'drop-after':'drop-before');
  } else (entry?.querySelector('.thumb')||e.target.closest('.art')||doc).classList.add('over');
});
document.addEventListener('dragleave',e=>{if (!e.relatedTarget) clearDrag()});
document.addEventListener('drop',e=>{
  clearDrag();
  const entry=e.target.closest('.entry'),panel=e.target.closest('.tile');
  if (dragged>=0) {
    e.preventDefault();
    if (!entry) return;
    let pos=Number(entry.dataset.index)+Number(after(e,entry));
    move(dragged,pos>dragged?pos-1:pos);
    dragged=-1;
  } else if (e.dataTransfer.files.length) {
    e.preventDefault();
    const i=panel?all('.tile').indexOf(panel):Number(entry?.dataset.index??selected);
    importPhotos([...e.dataTransfer.files],i);
  }
});

const popup=id('menu'), dialog=$('dialog');
function menu(anchor,items) {
  popup.replaceChildren();
  for (const [key,label,action] of items) {
    const button=document.createElement('button');
    if (key==='trash') button.className='danger';
    button.innerHTML=icon(key);
    button.append(label);
    button.onclick=()=>{popup.hidePopover();action()};
    popup.append(button);
  }
  popup.showPopover();
  const rect=anchor.getBoundingClientRect();
  popup.style.left=clamp(rect.right-popup.offsetWidth,8,innerWidth-popup.offsetWidth-8)+'px';
  popup.style.top=clamp(rect.bottom+5+popup.offsetHeight>innerHeight ? rect.top-popup.offsetHeight-5 : rect.bottom+5,8,innerHeight-popup.offsetHeight-8)+'px';
  popup.querySelector('button').focus({preventScroll:true});
}
id('close').onclick=()=>dialog.close();
function modal(title,content,button,action) {
  $('dialog h2').textContent=title;
  id('contents').innerHTML=content+`<div class="buttons"><button id="cancel">Отмена</button><button id="confirm" class="primary">${button}</button></div>`;
  id('cancel').onclick=()=>dialog.close();
  id('confirm').onclick=()=>{
    if (action()!==false) dialog.close();
  };
  dialog.showModal();
}
function rename() {
  modal('Название проекта','<input id="name" maxlength="70" aria-label="Название проекта">','Сохранить',()=>{
    const name=id('name').value.trim();
    if (!name) {id('name').focus();return false}
    checkpoint();
    project.name=name;
    $('#project span').textContent=name;
    changed();
  });
  id('name').value=project.name;
  id('name').select();
  id('name').onkeydown=e=>{if (e.key==='Enter') id('confirm').click()};
}
function replace(next) {
  modal('Сменить проект?','<p>Текущий черновик в этом браузере будет заменён. Можно сохранить его вместе с фотографиями.</p><button class="secondary" id="backup">Скачать текущий проект</button>','Продолжить',()=>{
    checkpoint();
    project=next;
    selected=-1;
    columns=0;
    render();
    changed();
    id('document').scrollTop=id('overview').scrollTop=0;
    if (next.cards.length===1) focusText(0);
  });
  id('backup').onclick=backup;
}
function backup() {
  Files.download(new Blob([JSON.stringify({version:2,...project})],{type:'application/json'}),project.name+'.json');
}
function validImage(src) {
  return typeof src==='string' && (!src || samples.includes(src) || /^data:image\/(jpeg|webp|png);base64,[a-z0-9+/]+=*$/i.test(src));
}
function valid(card) {
  return card && (card.template || (!card.parts && !card.secondary && !card.avatar)) && Object.keys(blank).every(key=>typeof card[key]===typeof blank[key]) &&
    Object.hasOwn(Art.layouts,card.layout) && ['left','right','center'].includes(card.align) &&
    [card.ink,card.paper].every(color=>/^#[a-f0-9]{6}$/i.test(color)) &&
    [card.x,card.y].every(n=>n>=0 && n<=1) && card.dim>=0 && card.dim<=85 &&
    card.size>=50 && card.size<=175 && card.scale>=1 && card.scale<=3 &&
    (card.template===undefined || Library.valid(card)) && Library.sources(card).every(validImage);
}
id('restore').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if (!file) return;
  try {
    const {name,cards,version}=JSON.parse(await file.text());
    if (![1,2].includes(version) || typeof name!=='string' || !Array.isArray(cards) || !cards.length || !cards.every(valid)) throw Error();
    for (const src of new Set(cards.flatMap(Library.sources))) await loadImage(src);
    replace({name,cards});
  } catch {notify('Не удалось прочитать проект. Выберите JSON из Instagram Cards.')}
};
id('project').onclick=e=>menu(e.currentTarget,[
  ['edit','Переименовать',rename],
  ['plus','Новый проект',()=>replace({name:'Без названия',cards:[emptyCard()]})],
  ['download','Скачать проект',backup],
  ['folder','Открыть проект',()=>id('restore').click()],
  ['book','Пример журнала',()=>replace(journal())],
  ['image','Пример «На север»',()=>replace(example())]
]);

let exporting=false;
async function exportImages(indices,format) {
  if (exporting) return;
  exporting=true;
  const btn=id('export'), original=btn.innerHTML;
  btn.disabled=true;
  try {
    const copy=snapshot();
    await typeReady;
    await Files.exportCards(copy,indices,format,loadImage,(n,total)=>btn.textContent=n+' / '+total);
    notify('Готово. Файл передан браузеру для скачивания.');
  } catch {
    notify('Не удалось собрать файл. Проверьте доступность фотографий.');
  } finally {
    btn.disabled=false;
    btn.innerHTML=original;
    exporting=false;
  }
}
function exportOne(i) {exportImages([i],'png')}
id('single').onclick=()=>exportOne(selected);
id('export').onclick=()=>{
  const count=project.cards.length;
  modal('Экспорт','<p>1080 × 1440 px · Без направляющих</p>'+
    '<label>Карточки<select id="scope"><option value="all">Все ('+count+')</option>'+
    (selected>=0?'<option value="single">Только '+pad(selected+1)+'</option>':'')+'</select></label>'+
    '<label>Формат<select id="format"><option value="png">PNG</option><option value="jpg">JPEG</option></select></label>',
    'Скачать',()=>exportImages(id('scope').value==='all'?project.cards.map((_,i)=>i):[selected],id('format').value));
  id('scope').onchange=()=>{
    id('confirm').textContent=id('scope').value==='all' && count>1?'Скачать ZIP':'Скачать';
  };
  id('scope').onchange();
};
document.addEventListener('keydown',e=>{
  if (dialog.open || id('catalog').open || popup.matches(':popover-open')) return;
  if ((e.ctrlKey || e.metaKey) && (e.code==='KeyZ' || e.code==='KeyY')) {
    e.preventDefault();
    id(e.shiftKey || e.code==='KeyY'?'redo':'undo').click();
    return;
  }
  if (e.key==='Escape') {
    if (selected>=0) closeStudio();
    else if (document.body.classList.contains('expanded')) id('expand').click();
  }
  if (selected<0 || e.target.matches('input,textarea,select')) return;
  if (e.key==='ArrowLeft') id('prev').click();
  if (e.key==='ArrowRight') id('next').click();
});
async function start() {
  try {store=await Files.readDraft()}
  catch {$('.status svg')?.remove();id('saved').textContent='Без сохранения';notify('Автосохранение недоступно. Скачайте проект перед закрытием.')}
  project=store?.draft || journal();
  switchTab('gallery');
  render();
  await typeReady;
  all('textarea').forEach(fitText);
  project.cards.forEach((card,i)=>draw(i));
}
