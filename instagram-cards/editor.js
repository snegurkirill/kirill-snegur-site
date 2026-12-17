'use strict';

const typeReady=Promise.all([
  ...Library.fonts.flatMap(family=>['400','700'].map(w=>document.fonts.load(w+' 48px "'+family+'"','АЯAz01'))),
  document.fonts.load('italic 400 42px Spectral','АЯAz01'),
  document.fonts.load('italic 700 42px Spectral','АЯAz01')
]).catch(()=>notify('Часть шрифтов не загрузилась. Обновите страницу перед экспортом.'));

function emptyCard() {
  const c=Library.apply('lead',blank);
  c.footer='none';
  c.ratio=[0,100,0];
  return c;
}
function journal() {
  const cards=['hero','voice','qaPhoto','catalog','feature','last'].map(key=>Library.apply(key,blank,'example'));
  cards[0].y=1;
  cards[0].dim=70;
  cards[0].size=137;
  cards[0].font='ONY Lavr';
  cards[3].src=samples[1];
  cards[4].src=samples[2];
  cards[4].parts[0]=Library.block('source','Каньон в долине реки','Исландия');
  cards[5].paper='#14291f';
  cards[5].ink='#d9ebbf';
  cards[5].parts[0].a='Хочется вернуться';
  cards[5].size=140;
  cards[5].mark='wide';
  return {name:'На север',cards};
}
const catalog=id('catalog');
let currentGroup=0, destination=-1;
id('browse').onclick=()=>openLibrary();
id('templates').onclick=()=>openLibrary(selected);
catalog.querySelector('header button').onclick=()=>catalog.close();
catalog.onclick=e=>{
  if (e.target!==catalog) return;
  const r=catalog.getBoundingClientRect();
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) catalog.close();
};
for (const [n,name] of Library.groups.entries()) {
  const button=document.createElement('button');
  button.textContent=name;
  button.onclick=()=>listGroup(n);
  id('categories').append(button);
}
function openLibrary(i=-1) {
  destination=i;
  catalog.classList.remove('componentPicker');
  catalog.querySelector('h2').textContent='Библиотека шаблонов';
  const current=project.cards[i];
  const type=Library.presets[current?.template]?.group;
  id('demo').parentElement.hidden=!!current;
  id('demo').checked=false;
  id('hint').textContent=current?'Выберите шаблон для карточки '+pad(i+1)+'. Текст и фотографии сохранятся.':
    'Выберите шаблон, чтобы добавить карточку. Содержание примера можно изменить.';
  catalog.showModal();
  listGroup(type??(i===-1?0:currentGroup));
}
function listGroup(group) {
  currentGroup=group;
  all('#categories button').forEach((btn,i)=>btn.setAttribute('aria-pressed',group===i));
  all('#categories button')[group].scrollIntoView({block:'nearest',inline:'nearest'});
  id('choices').replaceChildren();
  id('choices').scrollTop=0;
  Object.values(Library.presets).filter(t=>t.group===group).forEach(t=>{
    const button=document.createElement('button');
    button.dataset.template=t.id;
    button.setAttribute('aria-pressed',project.cards[destination]?.template===t.id);
    button.innerHTML=`<canvas width="360" height="480"></canvas><strong>${t.name}</strong><small>${t.ratio.join(' · ')}${['overlay','background'].includes(t.flow)?'  / фон':''}</small>`;
    button.title=t.kinds.map(kind=>Library.parts[kind][0]).join(' · ');
    const c=Library.apply(t.id,blank,'example');
    const canvas=button.firstElementChild;
    const paint=()=>Art.paint(canvas,c,1,8,images.get(c.src),false,{secondary:images.get(c.secondary)});
    paint();
    Promise.all([typeReady,...Library.sources(c).map(loadImage)]).then(paint).catch(()=>notify('Фото примера недоступно'));
    button.onclick=()=>{
      catalog.close();
      const i=destination<0?project.cards.length:destination;
      const base=project.cards[i]||blank;
      if (destination>=0 && base.template===t.id) {select(i);return}
      const card=Library.apply(t.id,base,destination>=0?'edit':id('demo').checked?'example':'empty');
      checkpoint();
      project.cards[i]=card;
      selected=i;
      render();
      changed();
      select(i);
      if (destination<0 && !id('demo').checked) focusText(i);
    };
    id('choices').append(button);
  });
}

function updateCard(i,apply) {
  checkpoint();
  apply(project.cards[i]);
  render();
  changed();
}
function addPart(i) {
  catalog.classList.add('componentPicker');
  catalog.querySelector('h2').textContent='Компоненты';
  id('hint').textContent='Выберите компонент, чтобы добавить его в карточку '+pad(i+1)+'. Порядок можно изменить в сценарии.';
  id('choices').replaceChildren();
  for (const [kind,[name]] of Object.entries(Library.parts)) {
    const button=document.createElement('button');
    button.dataset.kind=kind;
    button.innerHTML='<canvas width="540" height="190"></canvas><strong>'+name+'</strong>';
    const part=Library.block(kind,...Library.sampleCopy[kind]);
    Editorial.partPreview(button.firstChild,part);
    button.onclick=()=>{
      catalog.close();
      updateCard(i,c=>{
        if (!c.template) {
          const key={cover:'titleFoot',top:'hero',bottom:'titleFoot',middle:'hero',above:'imageFirst',
            below:'story',left:'column',right:'column',quote:'voice',text:'lead',end:'last',poster:'feature'}[c.layout];
          const next=Library.apply(key,c,'edit');
          if (['left','right','below'].includes(c.layout)) next.flow=c.layout;
          Object.assign(c,next,{ink:c.ink,paper:c.paper,mark:'none',align:c.align,footer:'none',number:c.number});
        }
        c.parts.push(Library.block(kind));
        if (!c.ratio[1]) {c.ratio=[65,25,10];c.dim=45}
      });
      switchTab('script');
      const input=row(i).querySelector('.part:last-of-type textarea');
      input.focus();
      input.scrollIntoView({block:'nearest'});
    };
    id('choices').append(button);
  }
  catalog.showModal();
  id('choices').scrollTop=0;
}
function partMenu(anchor,i,n) {
  const c=project.cards[i], p=c.parts[n];
  const move=at=>updateCard(i,c=>c.parts.splice(at,0,...c.parts.splice(n,1)));
  const options=[];
  if (p.kind==='author') options.push(['image',c.avatar?'Заменить портрет':'Добавить портрет',()=>pickExtra(i,'avatar')]);
  if (n) options.push(['up','Компонент выше',()=>move(n-1)]);
  if (n<c.parts.length-1) options.push(['lower','Компонент ниже',()=>move(n+1)]);
  options.push(['copy','Дублировать',()=>updateCard(i,c=>c.parts.splice(n+1,0,{...p}))]);
  options.push(['edit','Сменить тип',()=>{
    menu(anchor,Object.entries(Library.parts).map(([kind,[name]])=>['edit',name,()=>{
      updateCard(i,()=>{
        p.kind=kind;
        if (!Library.parts[kind][2] && p.b) {p.a=[p.a,p.b].filter(Boolean).join('\n');p.b=''}
      });
    }]));
  }]);
  options.push(['trash','Удалить компонент',()=>updateCard(i,c=>{
    c.parts.splice(n,1);
    if (!c.parts.length) c.parts.push(Library.block('text'));
  })]);
  menu(anchor,options);
}
function buildParts(entry,c,i) {
  const copy=entry.querySelector('.copy');
  const template=Library.presets[c.template];
  copy.innerHTML=`<button class="typeLabel">${Library.groups[template.group]} · ${template.name} ${icon('down')}</button>`;
  copy.firstChild.onclick=()=>openLibrary(i);
  if (!c.ratio[0] && !c.src) {
    entry.classList.add('no-photo');
    entry.querySelector('.thumb').hidden=true;
  }
  c.parts.forEach((p,n)=>{
    const [label,a,b]=Library.parts[p.kind];
    const part=document.createElement('div');
    part.className='part '+p.kind;
    const btn=document.createElement('button');
    btn.className='partName';
    btn.title='Настроить компонент «'+label+'»';
    btn.innerHTML=label+' '+icon('down');
    btn.onclick=()=>partMenu(btn,i,n);
    part.append(btn);
    const head=['heading','question','columns','quote'].includes(p.kind);
    for (const [key,placeholder] of [['a',a],['b',b]]) {
      if (!placeholder) continue;
      const field=document.createElement('textarea');
      field.rows=1;
      field.className=(head && (key==='a'||p.kind==='columns'))?'heading':'body';
      field.value=p[key];
      field.placeholder=placeholder;
      field.setAttribute('aria-label',placeholder+' '+pad(i+1));
      field.dataset.field='part'+n+key;
      field.dataset.part=n;
      field.dataset.prop=key;
      field.onselect=()=>{
        if (field.selectionStart!==field.selectionEnd) part.lastElementChild.hidden=false;
      };
      part.append(field);
    }
    const toolbar=document.createElement('div');
    toolbar.className='format';
    toolbar.hidden=true;
    for (const [delimiter,title] of [['**','Жирный'],['==','Выделить']]) {
      const button=document.createElement('button');
      button.textContent=title;
      button.onmousedown=e=>e.preventDefault();
      button.onclick=()=>{
        const field=part.querySelector('textarea:focus') || [...part.querySelectorAll('textarea')].find(t=>t.selectionStart!==t.selectionEnd);
        if (!field) return;
        const s=field.selectionStart,e=field.selectionEnd,value=field.value;
        const remove=s>=2 && value.slice(s-2,s)===delimiter && value.slice(e,e+2)===delimiter;
        const text=value.slice(s,e);
        if (remove) field.setRangeText(text,s-2,e+2);
        else field.setRangeText(delimiter+text+delimiter,s,e);
        field.focus();
        const d=remove?-2:2;
        field.setSelectionRange(s+d,e+d);
        field.dispatchEvent(new Event('input'));
      };
      toolbar.append(button);
    }
    part.append(toolbar);
    part.onfocusout=e=>{if (!part.contains(e.relatedTarget)) toolbar.hidden=true};
    copy.append(part);
  });
  const button=document.createElement('button');
  button.className='newPart';
  button.innerHTML=icon('plus')+'Компонент';
  button.onclick=()=>addPart(i);
  copy.append(button);
}

let upload;
function pickExtra(i,key) {
  upload={card:project.cards[i],key};
  id('extraImage').click();
}
id('extraImage').onchange=async e=>{
  const file=e.target.files[0],{card,key}=upload;
  e.target.value='';
  if (!file) return;
  try {
    const src=await Files.importPhoto(file);
    const i=project.cards.indexOf(card);
    if (i>=0) updateCard(i,c=>c[key]=src);
  } catch {notify('Не удалось открыть фото')}
};
function photoButton(container,key,label,visible,c) {
  const el=id(container);
  el.hidden=!visible;
  el.replaceChildren();
  if (!visible) return;
  const add=document.createElement('button');
  add.className='secondary';
  add.innerHTML=icon('image')+label;
  add.onclick=()=>pickExtra(selected,key);
  el.append(add);
  if (c[key]) {
    if (key==='secondary' && c.src) {
      const swap=document.createElement('button');
      swap.title='Поменять фото местами';
      swap.className='icon';
      swap.innerHTML='⇄';
      swap.onclick=()=>updateCard(selected,c=>{
        [c.src,c.secondary]=[c.secondary,c.src];
        c.x=c.y=.5;c.scale=1;
      });
      el.append(swap);
    }
    const img=new Image();
    img.src=c[key];
    add.replaceChild(img,add.firstChild);
    const remove=document.createElement('button');
    remove.className='icon';
    remove.innerHTML=icon('trash');
    remove.title='Убрать изображение';
    remove.onclick=()=>updateCard(selected,c=>c[key]='');
    el.append(remove);
  }
}
function updateInspector(c) {
  const t=Library.presets[c.template];
  $('#templates strong').textContent=t?t.name:Art.layouts[c.layout][0];
  $('#templates small').textContent=t?Library.groups[t.group]+' · Сменить':'Библиотека шаблонов';
  id('original').hidden=!!t;
  id('pattern').parentElement.hidden=!!t;
  for (const key of ['composition','extras','branding']) id(key).hidden=!t;
  if (!t) return;
  const [photo,text,space]=c.ratio;
  id('photoShare').value=photo;
  id('textShare').value=text;
  id('spaceShare').textContent=space;
  $('#meter i').style.width=photo+'%';
  $('#meter i+i').style.width=text+'%';
  const flow=id('flow');
  flow.replaceChildren();
  for (const [key,name] of Object.entries(Library.positions)) {
    if (!!photo!==!['start','center','end','split'].includes(key)) continue;
    if (!text && key!=='background') continue;
    if (key==='catalog' && (text<20 || photo<10)) continue;
    flow.add(new Option(name,key));
  }
  flow.value=c.flow;
  id('pairing').hidden=!photo || photo<10;
  id('pair').checked=c.pair;
  photoButton('secondPhoto','secondary','Второе фото',photo && c.pair,c);
  photoButton('portraitPhoto','avatar','Портрет автора',c.parts.some(p=>p.kind==='author'),c);
  for (const key of ['font','paragraph','mark','footer','folio']) id(key).value=c[key];
  id('folio').hidden=c.footer==='none'||c.number;
}
function showFit(c,result) {
  const lines=[];
  if (c.flow==='auto') lines.push(Library.positions[result.flow]);
  if (Editorial.bleed(c)) lines.push('Фото на весь фон');
  if (c.ratio[0] && !c.src) lines.push('Добавьте фото');
  if (!c.ratio[0] && c.src) lines.push('Фото сохранено. Для показа увеличьте его долю');
  if (c.pair && !c.secondary) lines.push('Нет второго фото');
  if (result.factor<c.size/100-.005) lines.push('Текст уменьшен до '+Math.round(result.factor*100)+'%');
  id('adapt').textContent=lines.join(' · ');
}
id('component').onclick=()=>addPart(selected);
for (const k of ['font','paragraph']) for (const name of Library.fonts) id(k).add(new Option(name,name));
for (const [i,key] of ['photoShare','textShare'].entries()) {
  id(key).onchange=e=>{
    const c=project.cards[selected];
    const ratio=c.ratio.slice();
    const raw=e.target.valueAsNumber;
    if (!Number.isFinite(raw)) {updateInspector(c);return}
    const hasText=c.parts.some(p=>p.a||p.b);
    const minText=hasText?10:0;
    ratio[i]=clamp(Math.round(raw),i===1?minText:0,i===0?100-minText:100);
    if (ratio[i]>0 && ratio[i]<10) ratio[i]=10;
    ratio[1-i]=Math.min(ratio[1-i],100-ratio[i]);
    if (ratio[1-i]>0 && ratio[1-i]<10) ratio[1-i]=0;
    if (hasText && !ratio[1]) ratio[1]=minText;
    if (!ratio[0] && !ratio[1]) ratio[1]=100;
    ratio[2]=100-ratio[0]-ratio[1];
    updateCard(selected,c=>{
      if (!!ratio[0]!==!!c.ratio[0]) c.flow=ratio[0]?'auto':'start';
      if (ratio[0]<10) {
        c.pair=false;
        if (c.flow==='catalog') c.flow='above';
      }
      if (!ratio[1]) c.flow='background';
      if (ratio[1] && c.flow==='catalog' && ratio[1]<20) c.flow='above';
      c.ratio=ratio;
    });
  };
}
for (const key of ['font','paragraph','mark','footer','flow','pair']) {
  id(key).onchange=e=>{
    const value=key==='pair'?e.target.checked:e.target.value;
    updateCard(selected,c=>{
      const wasBleed=Editorial.bleed(c);
      c[key]=value;
      if (key==='flow') {
        c.x=c.y=.5;c.scale=1;
        if (!wasBleed && Editorial.bleed(c)) {c.ink='#ffffff';c.paper='#121212'}
        if (!Editorial.bleed(c) && wasBleed) {c.ink='#101010';c.paper='#ffffff'}
      }
    });
  };
}
id('number').onchange=()=>updateInspector(project.cards[selected]);
id('folio').oninput=e=>{
  checkpoint(selected+'folio');
  project.cards[selected].folio=e.target.value;
  draw(selected);
  changed();
};
start();
