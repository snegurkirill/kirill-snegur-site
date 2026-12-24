'use strict'
;(()=>{
  const box=$('importBox'), message=$('message'), upload=$('upload')
  const norm=s=>String(s??'').trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').replace(/\s*\*$/,'')
  const aliases={
    name:['название','компания','название компании','организация','наименование','name','company'],
    cat:['категория','категории','категория компании','category','cat'],
    description:['описание','о компании','краткое описание','description','деятельность'],
    site:['сайт','ссылка','website','url','site','веб-сайт'],
    full:['полное название','полное наименование','full','full name']
  }
  const key=s=>Object.keys(aliases).find(k=>aliases[k].includes(norm(s)))
  const category=s=>model.categories.find(c=>[c.name,c.id,c.name.replace(/ы$/,'')].some(v=>norm(v)===norm(s)))
  const blank=()=>({name:'',cat:'',description:'',site:'',full:''})
  function rowsOf(data){
    const rows=data.map(row=>Array.from(row,v=>String(v??'').trim())).filter(row=>row.some(Boolean))
    if(!rows.length)return []
    const fields=rows[0].map(key)
    const header=fields.includes('name')||fields.filter(Boolean).length>=2
    if(header)rows.shift()
    const keys=header?fields:Object.keys(aliases)
    if(!header&&rows.some(r=>r.length>keys.length))throw Error('Добавьте заголовки столбцов или проверьте разделители.')
    return rows.map(row=>{
      const item=blank()
      row.forEach((v,i)=>{if(keys[i])item[keys[i]]=v})
      return item
    })
  }
  function messages(text){
    const result=[]
    for(const block of text.split(/\n\s*\n/)){
      let item=blank(), last=''
      for(const line of block.split('\n').map(s=>s.trim()).filter(Boolean)){
        const pair=line.match(/^([^:]{1,32}):\s*(.*)$/)
        const field=pair&&key(pair[1])
        if(field){
          if(field==='name'&&item.name){result.push(item);item=blank()}
          item[field]=pair[2]
          last=field
        }else if(/^https?:\/\/\S+$/i.test(line))item.site=line
        else if(category(line))item.cat=line
        else if(!item.name){
          const parts=line.split(/\s+[—–-]\s+/)
          item.name=parts.shift()
          if(parts.length&&category(parts[0]))item.cat=parts.shift()
          item.description=parts.join(' — ')
        }else{
          const target=last==='full'?'full':'description'
          item[target]=(item[target]+' '+line).trim()
        }
      }
      result.push(item)
    }
    return result
  }
  // Match identity clues near the company name, never infer from the URL.
  const kinds=[
    ['startups',/стартап|стартап-команда|startup/i],
    ['accel',/акселератор|технопарк|бизнес[- ]инкубатор/i],
    ['assoc',/ассоциаци[яи]|союз /i],
    ['research',/исследовательский (?:институт|центр)|научный центр|нии(?:\s|$)|институт океан/i],
    ['edu',/университет|колледж|академия|морская школа/i],
    ['events',/конференция|выставка|форум /i],
    ['finance',/венчурный фонд|инвестиционный фонд/i],
    ['gov',/министерство|федеральное агентство/i],
    ['project',/научно-образовательный проект/i],
    ['init',/общественная инициатива/i],
    ['commercial',/компания|производитель|ооо\s|ао\s|предприятие/i]
  ]
  function prose(block){
    const d=blank()
    let text=block.trim()
      .replace(/^(?:переслано от|пересланное сообщение|forwarded from|[^\n]{1,60},? \[\d\d[./]\d\d[./]\d{2,4}[^\]]*\])[^\n]*\n/gim,'')
      .replace(/^(?:привет(?:ствую)?|добрый (?:день|вечер)|здравствуйте|коллеги)[!,.\s]+/i,'')
      .replace(/^(?:добавьте|добавить|внесите|посмотрите|вот)\s*(?:,?\s*пожалуйста,?)?\s*(?:на витрину|в каталог|в витрину)?\s*/i,'')
      .replace(/^(?:контакты?|телефон|тел\.|почта|e-?mail|с уважением|спасибо)[\s,:!].*$/gim,'')
      .replace(/\S+@\S+|(?:\+7|8)(?:[\s()-]*\d){10}/g,'')
      .replace(/(?:https?:\/\/|www\.)[^\s<>«»"]+|(?:[\wа-яё-]+\.)+(?:ru|рф|com|org|io|net|tech|ai|su|pro|space|dev|online)(?![\wа-яё])(?:\/[^\s]*)?/gi,url=>{
        const link=url.replace(/[.,;:!?)]+$/,'')
        if(!d.site)d.site=/^https?:/i.test(link)?link:'https://'+link
        return ''
      })
      .replace(/(?:^|\s)(?:(?:наш|их|официальный)\s+)?(?:сайт|подробнее|ссылка|веб-сайт)\s*[:—-]?\s*(?=$|\n)/gim,'\n')
      .trim()
    const lines=text.split(/\n+/).map(s=>s.trim()).filter(Boolean)
    const explicit=lines.find(s=>category(s))
    if(explicit)text=lines.filter(s=>s!==explicit).join('\n')
    const separated=text.split(/\s+[—–-]\s+/)
    if(separated.length>=3&&category(separated[1])){
      d.name=separated.shift()
      d.cat=separated.shift()
      d.description=separated.join(' — ')
      return d
    }
    const quote=text.match(/^[^«“"\n]{0,75}[«“"]([^»”"\n]{1,100})[»”"]/)
    text=text.replace(/^(?:мы\s*[—–-]\s*|мы из (?:компании )?|представляю (?:компанию )?)/i,'')
    const parts=text.split(/\s+[—–-]\s+|\n+|[.!?]\s+|[, ]+(?=(?:разрабатыва|созда[её]|производ|занима|проектиру|дела[ею]|выпуска|предлага|специализиру|стро[ия]|поставля|исследу|помога|работа|предоставля|внедря|изготавлива|оказыва))/i)
    let name=quote?quote[1]:parts[0]
    let rest=quote?text.slice(text.indexOf(quote[1])+quote[1].length+1):text.slice(name.length)
    name=name.replace(/^(?:мы\s*[—–-]?\s*|представляю\s+|это\s+)?(?:стартап|компания|компанию|проект|команда)\s+/i,'').trim()
    if(!quote&&(/^(?:мы|наш[аи]?|разрабатываем|создаём|занимаемся|производим|делаем|ищем|привет|добрый|меня зовут)(?:\s|$)/i.test(name)||name.length>75)){
      name=''
      rest=text
    }
    d.name=name.replace(/[.,:;]+$/,'')
    d.description=rest.replace(/^[\s.,:;!—–-]+/,'').replace(/^(?:описание|о компании)\s*:\s*/i,'').replace(/\s+/g,' ').trim()
    const intro=quote?quote[0]:parts[0]
    const clues=intro+' '+d.description.replace(/^это\s+/i,'').split(/[,.\n]/)[0].split(/\s+/).slice(0,3).join(' ')
    const kind=kinds.find(([,re])=>re.test(clues))
    d.cat=explicit||kind?.[0]||''
    if(category(d.description)||/^(?:это )?(?:стартап|компания|проект)\.?$/i.test(d.description))d.description=''
    return d
  }
  function freeText(text){
    const blocks=text.split(/\n\s*\n|\n(?=\s*(?:\d+[.)]|[•▪])\s+)/)
    const result=[]
    for(let block of blocks){
      block=block.replace(/^\s*(?:\d+[.)]|[•▪])\s+/,'')
      const previous=result.at(-1)
      if(previous&&(/^(?:сайт|https?:|www\.|мы |наш[аи]? |занимаемся|разрабатываем|созда[её]м|производим)/i.test(block)||category(block))){
        result[result.length-1]+='\n'+block
      }else if(!/^(?:привет|здравствуйте|добрый день|спасибо)[!.]?\s*$/i.test(block))result.push(block)
    }
    return result.map(prose)
  }
  function parseText(raw,ext){
    const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^\n+|\n+$/g,'')
    if(!ext||ext==='txt'){
      const label=Object.values(aliases).flat().join('|')
      const start=new RegExp('^\\s*('+label+')\\s*:','i')
      if(start.test(text)){
        const separator=new RegExp('[,;|]?[^\\S\\n]+(?=(?:'+label+')\\s*:)','gi')
        return messages(text.replace(separator,String.fromCharCode(10)))
      }
    }
    const first=text.split('\n')[0]
    const del=['\t','|',';',','].find(d=>first.includes(d)&&
      (d!==','||ext==='csv'||key(first.split(',')[0])||category(first.split(',')[1])))
    if(!del&&!['csv','tsv'].includes(ext)){
      if(text.split('\n').some(line=>key(line.split(':')[0])&&line.includes(':')&&!/^сайт:/i.test(line)))return messages(text)
      return freeText(text)
    }
    const parsed=Readers.Papa.parse(text,{delimiter:del||(ext==='tsv'?'\t':','),skipEmptyLines:'greedy'})
    if(parsed.errors.length)throw Error('Проверьте кавычки и разделители в таблице.')
    return rowsOf(parsed.data)
  }
  let pending=[], revision=0, skipped=0
  const source=$('importSource'), preview=$('preview'), next=$('next'), accept=$('accept')
  const existing=()=>new Set([...model.companies,...drafts].map(d=>norm(d.name)).filter(Boolean))
  let page=0
  function fit(){
    if(preview.hidden)return
    preview.children[page]?.querySelectorAll('textarea').forEach(field=>{
      field.style.height='auto'
      field.style.height=field.scrollHeight+'px'
    })
  }
  function display(index){
    page=Math.max(0,Math.min(index,pending.length-1))
    Array.from(preview.children).forEach((card,i)=>{card.hidden=i!==page})
    $('pager').hidden=preview.hidden||pending.length<2
    $('position').textContent=(page+1)+' из '+pending.length
    $('prevCard').disabled=!page
    $('nextCard').disabled=page>=pending.length-1
    fit()
    box.scrollTop=0
  }
  $('prevCard').onclick=()=>display(page-1)
  $('nextCard').onclick=()=>display(page+1)
  window.addEventListener('resize',fit)
  function stage(review){
    source.hidden=next.hidden=review
    preview.hidden=accept.hidden=$('back').hidden=!review
    $('importTitle').textContent=review?'Предпросмотр карточек':'Импорт компаний'
    display(page)
  }
  function reset(){
    page=0
    pending=[]
    skipped=0
    preview.replaceChildren()
    accept.disabled=true
    $('report').textContent=''
  }
  function validate(){
    const seen=existing()
    let conflict=0
    pending.forEach((item,i)=>{
      const card=preview.children[i]
      const missing=columns.filter(([key])=>required.includes(key)&&!item[key]).map(([,title])=>title.toLowerCase())
      const name=norm(item.name)
      const duplicate=name&&seen.has(name)
      if(name)seen.add(name)
      if(duplicate&&!conflict)conflict=i+1
      card.querySelector('small').textContent=duplicate?'Название повторяется':missing.length?'Не заполнено — '+missing.join(', '):''
    })
    accept.disabled=Boolean(conflict)||!pending.length
    $('report').textContent=conflict?'Название повторяется в карточке № '+conflict:'К добавлению — '+pending.length+(skipped?' · Пропущено дублей — '+skipped:'')
  }
  function show(items){
    const seen=existing()
    for(const d of items){
      if(!Object.values(d).some(Boolean))continue
      const id=norm(d.name)
      if(id&&seen.has(id)){skipped++;continue}
      if(id)seen.add(id)
      const cat=category(d.cat)
      if(!cat&&d.cat)d.sourceCategory=d.cat
      d.cat=cat?.id||''
      if(/^[\wа-яё.-]+\.[a-zа-яё]{2,}(?:\/\S*)?$/i.test(d.site))d.site='https://'+d.site
      pending.push(d)
      const card=document.createElement('article')
      card.className='review'
      const remove=document.createElement('button')
      remove.textContent='×'
      remove.setAttribute('aria-label','Убрать карточку')
      remove.onclick=()=>{
        pending.splice(pending.indexOf(d),1)
        card.remove()
        display(page)
        validate()
      }
      card.append(remove)
      for(const [field,title] of columns){
        const caption=document.createElement('label')
        caption.textContent=title
        caption.className=field
        const control=document.createElement(field==='cat'?'select':'textarea')
        if(field==='cat'){
          control.add(new Option(d.sourceCategory?'Уточните — '+d.sourceCategory:'Выберите категорию',''))
          for(const c of model.categories)control.add(new Option(c.name,c.id))
        }
        control.value=d[field]
        control.setAttribute('aria-label',title)
        if(field!=='cat')control.rows=1
        function syncCategory(){
          caption.dataset.value=control.selectedOptions[0].textContent
          caption.style.setProperty('--tag',colors[control.selectedIndex-1]||'#f2f2f1')
        }
        if(field==='cat')syncCategory()
        control.oninput=()=>{
          d[field]=control.value.trim()
          if(field==='cat')syncCategory()
          fit()
          validate()
        }
        caption.append(control)
        card.append(caption)
      }
      card.append(document.createElement('small'))
      preview.append(card)
    }
    if(!pending.length){
      $('report').textContent=skipped?'Все компании уже есть в таблице':'Не удалось найти компании'
      return
    }
    stage(true)
    validate()
    $('back').focus({preventScroll:true})
  }
  async function read(file){
    if(preview.children.length){stage(true);validate();return}
    next.disabled=message.disabled=upload.disabled=true
    next.textContent='Обработка…'
    const ticket=++revision
    reset()
    try{
      const ext=file?.name.split('.').pop().toLowerCase()
      if((file?.size||message.value.length)>5000000)throw Error('Выберите файл меньше 5 МБ.')
      let items
      if(ext==='xlsx')items=rowsOf(await Readers.readSheet(file,1))
      else{
        if(file&&!['csv','tsv','txt'].includes(ext))throw Error('Сохраните файл в XLSX, CSV, TSV или TXT.')
        let text=message.value
        if(file){
          const bytes=await file.arrayBuffer()
          try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
          catch{text=new TextDecoder('windows-1251').decode(bytes)}
        }
        if(!text.trim())throw Error('Файл пуст')
        items=parseText(text,ext)
      }
      if(ticket!==revision)return
      if(items.length>500)throw Error('Разделите список на части до 500 компаний.')
      show(items)
    }catch(error){
      if(ticket===revision)$('report').textContent=extMessage(file,error)
    }finally{
      if(ticket===revision)unlock()
    }
  }
  function unlock(){
    message.disabled=upload.disabled=false
    next.textContent='Показать превью'
    next.disabled=!message.value.trim()&&!upload.files.length
  }
  function extMessage(file,error){
    return file&&/\.xlsx$/i.test(file.name)&&!/[а-я]/i.test(error.message)?'Не удалось прочитать Excel. Проверьте первый лист или сохраните таблицу как CSV.':error.message
  }
  $('importOpen').onclick=()=>{box.showModal();message.focus()}
  $('dismiss').onclick=()=>box.close()
  box.onclose=()=>{
    revision++
    reset()
    upload.value=message.value=''
    stage(false)
    unlock()
  }
  message.oninput=()=>{upload.value='';reset();unlock()}
  upload.onchange=()=>{if(upload.files.length)message.value='';reset();unlock()}
  next.onclick=()=>read(upload.files[0])
  $('back').onclick=()=>{
    stage(false)
    $('report').textContent=''
    if(!pending.length)reset()
    message.focus()
  }
  $('accept').onclick=()=>{
    for(const item of pending.slice().reverse()){drafts.push(item);addDraft(item)}
    $('search').value=''
    search()
    persist()
    update()
    box.close()
    document.querySelector('.grid').scrollTo(0,0)
  }
})()
