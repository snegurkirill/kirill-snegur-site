'use strict';
// Content order is independent of the selected visual arrangement.
const Cards = (() => {
  const layouts={
    cover:{
      signal:'Заголовок и знак',
      gate:'Заголовок и арка',
      names:'Два заголовка',
      wide:'Фото над заголовком',
      window:'Фото в поле',
      dark:'Типографическая обложка',
      cover:'Заголовок на фото',
      corner:'Фото в правом углу'
    },
    content:{
      text:'Текст',
      highlight:'Выделение в тексте',
      feature:'Фото с подписью',
      first:'Фото над текстом',
      story:'Текст и фото',
      quote:'Цитата слева',
      center:'Цитата по центру',
      frame:'Цитата в рамке'
    }
  };
  const roles={heading:'заголовок',body:'наборный текст',quote:'цитата',italic:'курсив'};
  const modes={background:'на фоне',grid:'в сетке'};
  const group=layout=>Object.hasOwn(layouts.cover,layout)?'cover':'content';
  const background=layout=>['cover','signal','gate','names','feature'].includes(layout);
  const photo=(src,mode='grid',caption='')=>({src,mode,caption,x:.5,y:.5,zoom:1});
  const text=(value='',type='body')=>({type,value});
  const card=(layout='story',photos=[],texts=[],footer=true)=>({layout,photos,texts,footer});
  // Source rectangles crop the embedded illustrations without flattening
  // captions, the four-picture spread or the footer into the editable blocks.
  const assets={
    cathedral:['cathedral'],centre:['centre'],courtyard:['courtyard',0,109,1080,1331],
    theatre:['theatre'],hall:['hall'],stage:['stage',0,109,1080,1331],
    library:['library',51,540,976,662],
    nave:['hereford',0,0,540,720],towerView:['hereford',540,0,540,720],
    stone:['hereford',0,720,540,720],interior:['hereford',540,720,540,720],
    wharf:['wharf',51,483,977,662],tower:['tower',0,109,1080,1331],
    glass:['research',51,985,372,320],research:['research',438,658,588,647]
  };
  const url=src=>Object.hasOwn(assets,src)?'photos/architecture/'+assets[src][0]+'.jpg':src;
  function sample() {
    const name='Twentieth Century Society опубликовала ежегодный список Coming of Age';
    const maggie='Maggie’s Cancer Caring Centre, Edinburgh\nФото: Richard Murphy Architects';
    const olivier='Olivier Theatre\nИсточник: Feilden Clegg Bradley Studios';
    const bg=(key,caption)=>photo(key,'background',caption);
    const image=(key,caption)=>photo(key,'grid',caption);
    return {name,margin:50,cards:[
      card('cover',[{...bg('cathedral'),x:.17,y:1}],[text(name,'heading')]),
      card('first',[image('centre',maggie)],[text('Организация Twentieth Century Society занимается сохранением архитектуры XX века. В список 2026 года вошли первый центр поддержки онкологических больных Мэгги в Эдинбурге, библиотека колледжа Иисуса в Кембридже и международная железнодорожная станция в Ашфорде. Все они были открыты в 1996 году.')]),
      card('feature',[bg('courtyard',maggie)],[],false),
      card('story',[image('theatre'),image('hall',olivier)],[text('В список также вошел современный школьный театр-трансформер The Olivier Theatre, построенный из дуба на территории школы-пансиона Бидейлс в графстве Хэмпшир.')]),
      card('feature',[bg('stage',olivier)],[],false),
      card('story',[image('library','Mappa Mundi and Chained Library\nФото: Elbourn Architects')],[text('В 1996 году при Херефордском соборе построили библиотеку для хранения крупнейшей сохранившейся средневековой карты мира и уникального собрания книг, прикрепленных цепями к полкам. В архитектуре здания сочетаются мотивы готики, традиции движения «Искусства и ремесла» и деревянные конструкции из дуба.')]),
      card('feature',['nave','towerView','stone','interior'].map(key=>bg(key)),[],false),
      card('story',[image('wharf','Oxo Tower Wharf\nИсточник: Lifschutz Davidson Sandilands')],[text('Среди лондонских объектов — пешеходный мост West India Quay, напоминающий водомерку, и комплекс Oxo Tower Wharf. В 1990-х годах бывшие промышленные помещения последнего превратили в доступное жилье, художественные мастерские, магазины и выставочные пространства.')]),
      card('feature',[bg('tower','Oxo Tower Wharf')],[],false),
      card('story',[image('glass'),image('research','Control Techniques R&D HQ\nФото: Andrew Putler / The Arup Journal, № 3, 1997')],[text('В 1996 году в валлийском городе Ньютауне по проекту Arup Associates построили научно-исследовательский центр Control Techniques. Здание в стиле хай-тек повторяет очертания земляных укреплений средневекового замка. Его характерные особенности — изогнутый план, остеклённый фасад с перфорированными солнцезащитными экранами и кровля, напоминающая крыло.')]),
      card('frame',[],[text('Техническая эстетика — журнал о технологиях и культуре.\nЧитайте нас в соцсетях и на techestetica.ru','italic')],false)
    ]};
  }
  const oldPhoto=/^photos\/(beach|canyon|river|valley)\.jpg$/;
  function validImage(src) {
    return typeof src==='string' && (Object.hasOwn(assets,src) || oldPhoto.test(src) ||
      /^data:image\/(?:jpeg|webp|png);base64,[a-z0-9+/]+=*$/i.test(src));
  }
  function validOld(c) {
    return c && typeof c.layout==='string' && Object.hasOwn(Art.layouts,c.layout) &&
      ['title','body','src'].every(k=>typeof c[k]==='string') &&
      [c.src,c.secondary,c.avatar].every(src=>!src || validImage(src)) &&
      ['left','right','center'].includes(c.align) && [c.ink,c.paper].every(v=>/^#[a-f0-9]{6}$/i.test(v)) &&
      [c.size,c.dim,c.scale,c.x,c.y].every(Number.isFinite) && c.size>=50 && c.size<=175 &&
      c.scale>=1 && c.scale<=3 && (c.template===undefined || Library.valid(c));
  }
  function migrate(c,i) {
    if (!validOld(c)) throw Error('Некорректная карточка');
    const template=c.template||c.layout;
    const layout=({
      hero:'signal',duo:'names',panel:'wide',two:'wide',inset:'window',issue:'dark',
      titleFoot:'cover',full:'feature',poster:'feature',imageFirst:'first',above:'first',
      qaPhoto:'first',voice:'center',speaker:'quote',arch:'frame',more:'frame',essay:'text',
      bottom:'cover',top:'cover',middle:'cover',cover:'cover',feature:'feature'
    })[template] || (c.src?'story':i===0?'dark':'text');
    const result=card(layout,[],[],!!(c.number || (c.footer && c.footer!=='none')));
    for (const src of [c.src,c.secondary,c.avatar]) {
      if (src) result.photos.push(photo(src,background(layout)?'background':'grid'));
    }
    const parts=c.template?c.parts:[{kind:'heading',a:c.title},{kind:'text',a:c.body}];
    const plain=value=>c.template?value.replace(/(\*\*|==)(.+?)\1/gs,'$2'):value;
    for (const part of parts) {
      const kind=part.kind,a=plain(part.a),b=plain(part.b);
      if (kind==='source' && result.photos.length) {
        const target=result.photos.find(p=>!p.caption);
        if (target) {target.caption=[a,b].filter(Boolean).join('\n');continue}
      }
      if (a) result.texts.push(text(a,['heading','question','columns'].includes(kind)?'heading':kind==='quote'?'quote':kind==='link'?'italic':'body'));
      if (b) result.texts.push(text(b,kind==='columns'?'heading':'body'));
    }
    // Preserve the original pixels until this card is first edited.
    result.original=c;
    return result;
  }
  function validCard(c) {
    return c && typeof c.layout==='string' && Object.hasOwn(layouts[group(c.layout)],c.layout) &&
      typeof c.footer==='boolean' && Array.isArray(c.photos) && Array.isArray(c.texts) &&
      c.photos.every(p=>p && validImage(p.src) && Object.hasOwn(modes,p.mode) &&
        typeof p.caption==='string' && [p.x,p.y].every(n=>Number.isFinite(n) && n>=0 && n<=1) &&
        Number.isFinite(p.zoom) && p.zoom>=1 && p.zoom<=4) &&
      c.texts.every(t=>t && Object.hasOwn(roles,t.type) && typeof t.value==='string') &&
      (!c.original || validOld(c.original));
  }
  function read(value) {
    const {name,cards,version,margin}=value;
    if (typeof name!=='string' || !Array.isArray(cards)) throw Error();
    if (version===3 && cards.every(validCard)) return {name,cards,margin:margin===50?50:100};
    if (version==null || version===1 || version===2) return {name,cards:cards.map(migrate),margin:100};
    throw Error('Версия проекта не поддерживается');
  }
  const clone=c=>({...c,photos:c.photos.map(p=>({...p})),texts:c.texts.map(t=>({...t}))});
  return {layouts,group,roles,modes,background,card,photo,text,assets,url,sample,read,clone};
})();
