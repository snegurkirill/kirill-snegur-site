// Read-only compatibility with version 2 documents.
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
  return {presets,valid};
})();
