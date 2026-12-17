// Editorial presets describe content independently of where it is placed.
// Shares are percentages of the working area after fixed margins and gutters.
const Library = (() => {
  const groups = ['Обложка','Контент','Интервью','Цитата','Объект','Финал'];
  const parts = {
    heading:['Заголовок','Заголовок'],
    intro:['Лид','Вводный абзац'],
    text:['Абзац','Основной текст'],
    question:['Вопрос и ответ','Вопрос','Ответ'],
    quote:['Цитата','Текст цитаты'],
    author:['Автор','Имя','Роль или должность'],
    columns:['Две колонки','Слева','Справа'],
    fact:['Строка таблицы','Свойство','Значение'],
    source:['Подпись и источник','Подпись','Источник'],
    link:['Призыв и ссылка','Призыв','Адрес или контакт'],
    label:['Рубрика','Название рубрики']
  };
  const presets = {};
  const dark={paper:'#101010',ink:'#ffffff'}, blue={paper:'#b4c9ff'};
  function add(id,group,name,ratio,flow,kinds,options={}) {
    presets[id]={id,group,name,ratio,flow,kinds:kinds.split(' '),...options};
  }
  add('hero',0,'Фото и заголовок',[60,30,10],'background','heading intro',{...dark,mark:'wide',footer:'topline',large:88});
  add('duo',0,'Имя и тема',[60,30,10],'background','columns',{...dark,mark:'wide',footer:'topline'});
  add('panel',0,'Фото над текстом',[50,30,20],'above','heading',{mark:'base'});
  add('two',0,'Двойной заголовок',[50,30,20],'above','columns',{mark:'base'});
  add('inset',0,'Фото в поле',[30,40,30],'inset','heading',{...dark,footer:'bottom'});
  add('issue',0,'Типографика',[0,40,60],'end','heading intro',{...dark,footer:'top',large:112});
  add('opening',0,'Анонс с лидом',[40,40,20],'below','heading intro source',{footer:'bottom'});
  add('titleFoot',0,'Текст на фото внизу',[55,35,10],'overlay','heading intro',{...dark,large:122});
  add('story',1,'Текст и фото',[40,40,20],'auto','text source',{footer:'bottom'});
  add('spread',1,'Два фото',[40,40,20],'below','text source',{pair:true,footer:'bottom'});
  add('feature',1,'Фото с подписью',[90,10,0],'background','source',{...dark,footer:'bottom',dim:55});
  add('essay',1,'Статья',[0,80,20],'start','text text',{footer:'bottom'});
  add('lead',1,'Акцент и текст',[0,75,25],'start','heading text',{large:64,footer:'bottom'});
  add('column',1,'Вертикальное фото',[50,50,0],'left','text source',{footer:'bottom'});
  add('imageFirst',1,'Снимок и абзац',[55,35,10],'above','source text',{footer:'bottom'});
  add('portrait',1,'Портрет внизу',[30,55,15],'corner','text source',{footer:'bottom'});
  add('qa',2,'Вопрос и ответ',[0,85,15],'start','question',{footer:'bottom',number:true});
  add('dialogue',2,'Две реплики',[0,90,10],'start','question question',{footer:'bottom',number:true});
  add('apart',2,'С паузой',[0,65,35],'split','question',{...dark,footer:'bottom',number:true});
  add('qaPhoto',2,'Интервью с фото',[45,45,10],'above','source question',{footer:'bottom',number:true});
  add('speaker',3,'Цитата с автором',[0,65,35],'start','question author',{...dark,footer:'bottom'});
  add('voice',3,'По центру',[0,65,35],'center','quote author',{...blue,align:'center',footer:'bottom'});
  add('arch',3,'В рамке',[0,60,40],'center','quote author',{...dark,mark:'arch',align:'center'});
  add('catalog',4,'Паспорт с фото',[40,55,5],'catalog','heading fact fact text',{paper:'#f4f4f5',large:48});
  add('facts',4,'Паспорт без фото',[0,65,35],'split','heading fact fact text',{paper:'#f4f4f5',large:48});
  add('full',4,'Объект крупно',[100,0,0],'background','source',{...dark,footer:'bottom',dim:12});
  add('more',5,'Продолжение',[0,40,60],'center','link',{align:'center',mark:'arch'});
  add('last',5,'Финальный вопрос',[0,35,65],'end','heading',{...dark,large:66,footer:'bottom'});
  add('credits',5,'Выходные данные',[0,55,45],'center','label author link',{...blue,align:'center'});
  const positions = {auto:'Авто',above:'Фото сверху',below:'Фото снизу',left:'Фото слева',right:'Фото справа',
    background:'Текст на фото сверху',overlay:'Текст на фото снизу',inset:'Фото по центру',corner:'Фото в углу',
    catalog:'Фото после таблицы',start:'Текст вверху',center:'Текст в центре',end:'Текст внизу',split:'Текст с паузой'};
  const sampleCopy = {
    heading:['На север. Дорога вдоль океана'],
    intro:['Путевые заметки из Исландии и Шотландии'],
    columns:['Остров\nСкай','Смена\nсвета'],
    label:['Путевые заметки'],
    text:['На берегу ==чёрный песок==. Вода уходит, и на несколько секунд в песке отражается небо. Затем приходит следующая волна.'],
    question:['— Что вы помните о первой поездке на север?', '— Свет. К вечеру он стал таким низким, что даже небольшие камни отбрасывали тени в несколько метров.'],
    source:['Чёрный пляж у подножия Вестрахорна','Фото из коллекции Unsplash'],
    quote:['«В горах я перестаю понимать масштаб. Только когда на тропе появляется человек, становится видно, как далеко на самом деле до реки».'],
    author:['Из путевого дневника', 'Исландия, южное побережье'],
    fact:['Страна','Исландия'],
    link:['Больше путевых заметок','snegur.space']
  };
  const secondCopy = {
    text:['Мы ждали, пока рассеется туман. Из облаков показалась сначала одна вершина, а через минуту стала видна вся гряда.'],
    question:['— А погода?', '— На острове Скай за вечер мы застали все четыре времени года.'],
    fact:['Регион','Восточное побережье']
  };
  function block(kind,a='',b='') {return {kind,a,b}}
  function fields(card) {
    if (card.parts) return card.parts.flatMap(p=>[p.a,p.b]).filter(Boolean);
    return [card.title,card.body].filter(Boolean);
  }
  function apply(key,base,mode='empty') {
    const t=presets[key], demo=mode==='example', editing=mode==='edit';
    const blocks=t.kinds.map((kind,i)=>{
      const copy=t.kinds.indexOf(kind)<i ? secondCopy : sampleCopy;
      return block(kind,...(demo?copy[kind]:[]));
    });
    if (editing) {
      // Match like roles first, including repeated interview pairs and facts.
      // Only remap unmatched copy. Never use a title as a photo credit.
      const auxiliary=['author','fact','source','link','label'];
      const carry=(base.parts || [block('heading',base.title),block('text',base.body)])
        .filter(p=>p.a || p.b);
      const unmatched=[];
      for (let i=0;i<blocks.length;i++) {
        const j=carry.findIndex(p=>p.kind===blocks[i].kind);
        if (j>=0) blocks[i]={...carry.splice(j,1)[0]};
        else if (!auxiliary.includes(blocks[i].kind)) unmatched.push(blocks[i]);
      }
      const main=carry.filter(p=>!auxiliary.includes(p.kind));
      if (blocks[0].kind==='link' && !blocks[0].a && !blocks[0].b) unmatched.push(blocks[0]);
      const tail=main.map(p=>({...p}));
      function take() {
        if (!tail.length) return '';
        const part=tail[0];
        const value=part.a || part.b;
        if (part.a && part.b) tail[0]=block('text',part.b);
        else tail.shift();
        return value;
      }
      for (const p of unmatched) {
        if (tail[0]?.kind==='question' && p.kind==='text') {
          Object.assign(p,tail.shift());
          continue;
        }
        p.a=take();
        if (parts[p.kind].length===3) p.b=take();
      }
      blocks.push(...tail,...carry.filter(p=>auxiliary.includes(p.kind)).map(p=>({...p})));
    }
    const card={...base,template:key,parts:blocks,title:'',body:'',flow:t.flow,ratio:[...t.ratio],
      layout:'text',pair:!!t.pair,secondary:base.secondary||'',avatar:base.avatar||'',
      font:'ONY One',paragraph:'Spectral',paper:t.paper||'#ffffff',ink:t.ink||'#101010',
      align:t.align||'left',mark:t.mark||'none',footer:t.footer||'none',folio:base.folio||'',
      number:!!t.number,dim:t.dim??44,pattern:false,scale:1,x:.5,y:.5,size:100};
    if (editing && base.template && base.pair && card.ratio[0]) card.pair=true;
    if (editing && !card.ratio[1] && fields(card).length) card.ratio=[80,20,0];
    if (demo) {
      const photo=['hero','inset','full','portrait','titleFoot'].includes(key)?0:key==='qaPhoto'?3:1;
      if (t.ratio[0]) card.src=samples[photo];
      if (card.pair) card.secondary=samples[2];
      if (t.footer && !t.number) card.folio='Путевые заметки';
      const overrides={issue:'На север',catalog:'Вестрахорн',facts:'Вестрахорн',last:'Сколько оттенков у северного неба?',hero:'На север',titleFoot:'На север',lead:'«Вода уходит, и на песке отражается небо»'};
      if (overrides[key]) card.parts[0].a=overrides[key];
      if (key==='full') card.parts[0]=block('source');
      if (key==='portrait') card.parts[1]=block('source','Каньон в долине реки','Исландия');
      if (key==='qaPhoto') card.parts[0]=block('source','Остров Скай','Шотландия');
      if (key==='speaker') card.parts[0]=block('question','— Какой кадр запомнился больше всего?',sampleCopy.quote[0]);
    }
    return card;
  }
  const sources=c=>[c.src,c.secondary,c.avatar].filter(Boolean);
  const fonts=['ONY One','ONY Lavr','Spectral','Source Sans 3'];
  function valid(c) {
    if (typeof c.template!=='string' || typeof c.flow!=='string' || !Object.hasOwn(presets,c.template) || !Array.isArray(c.parts) || !c.parts.length) return false;
    return c.parts.every(p=>p && Object.hasOwn(parts,p.kind) && typeof p.kind==='string' && typeof p.a==='string' && typeof p.b==='string') &&
      Object.hasOwn(positions,c.flow) && Array.isArray(c.ratio) && c.ratio.length===3 &&
      c.ratio.every(v=>Number.isInteger(v) && v>=0) && (!c.ratio[0] || c.ratio[0]>=10) && (!c.ratio[1] || c.ratio[1]>=10) && c.ratio[0]+c.ratio[1]>0 && c.ratio.reduce((a,b)=>a+b,0)===100 &&
      fonts.includes(c.font) && fonts.includes(c.paragraph) && typeof c.pair==='boolean' &&
      ['none','top','bottom','topline'].includes(c.footer) && ['none','arch','wide','base'].includes(c.mark) &&
      typeof c.folio==='string' && typeof c.avatar==='string' && typeof c.secondary==='string';
  }
  return {groups,parts,presets,positions,apply,block,sources,fonts,valid,sampleCopy};
})();
