'use strict'
const $ = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const colors = ['#dcebf7','#f8e3cf','#dff0e5','#efe2f8','#fbe3e4','#eceae6','#dce9fa','#fff0cd','#f6dfec','#e5ebd4','#e9e5fa']
const columns = [
  ['name','Название','Aa',23], ['cat','Категория','◉',19],
  ['full','Полное название','≡',26], ['description','Описание','≡',30], ['site','Сайт','↗',20]
]
let publishedRev, model, busy = false
const version='ocean-map-concept'
const removed=new Set()
const activeEdits=()=>[...edits.values()].filter(e=>!removed.has(model.companies[e.index].id))
const edits = new Map()
const required = ['name','cat','description']
let drafts = []
const draftKey = ()=>'ocean-drafts:'+version
const ready = row=>required.every(key=>row[key]?.trim())
function persist(){
  if(shared){
    schedule()
    return
  }
  try{
    localStorage.setItem(draftKey(),JSON.stringify(drafts))
    $('status').textContent=drafts.some(d=>!ready(d))?'Неполные строки останутся в этом браузере':''
  }catch{
    $('status').textContent='Черновики не сохраняются в браузере'
  }
}
function addDraft(draft){
  if(shared&&!draft.uid)draft.uid=crypto.randomUUID()
  const row=$('rows').insertRow(0)
  row.className='draft'
  const remove=document.createElement('button')
  remove.textContent='×'
  remove.title='Удалить черновик'
  remove.onclick=()=>{
    if(Object.values(draft).some(Boolean)&&!confirm('Удалить черновик компании?'))return
    drafts=drafts.filter(d=>d!==draft)
    row.remove()
    persist()
    search()
    update()
  }
  const tools=row.insertCell()
  const pick=document.createElement('input')
  if(shared){
    pick.type='checkbox'
    pick.title='Включить в публикацию'
    pick.disabled=!ready(draft)
    pick.onchange=()=>{if(pick.checked)chosen.add(draft);else chosen.delete(draft);update()}
    tools.append(pick)
  }
  tools.append(remove)
  for(const [key,title] of columns){
    const select=key==='cat'
    const field=document.createElement(select?'select':'div')
    field.setAttribute('aria-label',title+' новой компании')
    if(select){
      field.required=true
      field.add(new Option(draft.sourceCategory?'Уточните — '+draft.sourceCategory:'Выберите категорию',''))
      for(const c of model.categories)field.add(new Option(c.name,c.id))
      field.value=draft.cat
      field.style.backgroundColor=colors[field.selectedIndex-1]||'#eee'
    }else{
      field.contentEditable='plaintext-only'
      field.dataset.placeholder=required.includes(key)?title:''
      field.textContent=draft[key]
      field.onkeydown=e=>{
        if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();field.blur()}
      }
    }
    field.oninput=()=>{
      draft[key]=select?field.value:field.innerText.trim()
      if(shared&&!ready(draft)){chosen.delete(draft);pick.checked=false}
      pick.disabled=!ready(draft)
      if(select)field.style.backgroundColor=colors[field.selectedIndex-1]||'#eee'
      persist()
      update()
    }
    row.insertCell().append(field)
  }
  return row
}
$('add').onclick=()=>{
  const draft={name:'',cat:'',description:'',full:'',site:''}
  drafts.push(draft)
  const row=addDraft(draft)
  $('search').value=''
  search()
  document.querySelector('.grid').scrollTo(0,0)
  row.cells[1].firstChild.focus()
  persist()
  update()
}
function update(){
  for(const id of ['publish','add','importOpen'])$(id).hidden=!key
  const count=removed.size+activeEdits().length+drafts.filter(publishable).length
  $('importOpen').disabled=$('add').disabled=busy||!model
  $('publish').disabled = busy || !count || Boolean(dirtyShared())
  $('publish').textContent = 'Опубликовать'+(count?' · '+count:'')
}
function search(){
  const q = $('search').value.toLowerCase().trim()
  let n = 0
  for(const row of $('rows').rows){
    const text = [...row.cells].map(cell=>cell.querySelector('select')?.selectedOptions[0].textContent ?? cell.textContent).join(' ')
    row.hidden = !text.toLowerCase().includes(q)
    if(!row.hidden)n++
  }
  $('count').textContent = n
}
function draw(){
  const fields = columns
  $('head').replaceChildren()
  $('rows').replaceChildren()
  for(const [key,title,icon,width] of [['id','№',''],...fields]){
    const th = document.createElement('th')
    th.textContent = title+(required.includes(key)?' *':'')
    th.dataset.icon = icon
    if(width){ const ratio=width / fields.reduce((sum,f)=>sum+f[3],0); th.style.width='calc('+ratio*100+'% - '+ratio*48+'px)' }
    $('head').append(th)
  }
  model.companies.forEach((company,index)=>{
    const row = $('rows').insertRow()
    const number=row.insertCell()
    number.textContent=company.id
    if(key){
      const button=document.createElement('button')
      button.className='deleteCompany'
      number.append(button)
      function mark(deleting){
        if(deleting)removed.add(company.id)
        else removed.delete(company.id)
        row.classList.toggle('deleting',deleting)
        for(const cell of [...row.cells].slice(1))cell.inert=deleting
        button.textContent=deleting?'↶':'×'
        button.title=(deleting?'Отменить удаление':'Удалить компанию')+' «'+company.name+'»'
        button.setAttribute('aria-label',button.title)
      }
      button.onclick=()=>{mark(!removed.has(company.id));update()}
      mark(false)
    }
    for(const [key,title] of fields){
      const cell = row.insertCell()
      const category = key==='cat'
      const input = document.createElement(category?'select':'div')
      input.setAttribute('aria-label',title+' №'+company.id)
      cell.append(input)
      const initial = company[key] ?? ''
      if(category){
        for(const c of model.categories)input.add(new Option(c.name,c.id))
        input.value = initial
        input.style.backgroundColor = colors[input.selectedIndex]
      }else{
        input.contentEditable = 'plaintext-only'
        input.textContent = initial
        input.onkeydown = e=>{
          if(e.key==='Escape'){input.textContent=initial;input.oninput();input.blur()}
          if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();input.blur()}
        }
      }
      if(!key){
        if(category)input.disabled=true
        else input.contentEditable='false'
        continue
      }
      input.oninput = ()=>{
        if(category)input.style.backgroundColor = colors[input.selectedIndex]
        const value = category?input.value:input.innerText.trim()
        if(value===initial)edits.delete(cell)
        else edits.set(cell,{index,key,value})
        cell.classList.toggle('dirty',edits.has(cell))
        $('status').textContent=''
        update()
      }
    }
  })
  drafts.forEach(addDraft)
  search()
  update()
}
async function load(){
  const selected=version
  $('rows').inert=true
  busy=true
  update()
  $('status').textContent='Загрузка…'
  try{
    const res=await fetch('../'+selected+'/data.js',{cache:'no-store'})
    if(!res.ok)throw Error()
    const text=await res.text()
    const data=JSON.parse(text.split('window.OCEAN_MAP = ')[1].replace(/;\s*$/,''))
    const live=await readShowcase(selected,data.companies)
    data.companies=live.companies
    const remote=key?await api(selected):null
    publishedRev=live.publishedRev
    model=data
    shared=remote?snapshot(remote):null
    chosen.clear()
    drafts=remote?.rows||[]
    if(!shared)try{drafts=JSON.parse(localStorage.getItem(draftKey())||'[]')}catch{}
    removed.clear()
    edits.clear()
    $('search').value=''
    draw()
    if(shared)$('status').textContent='Синхронизировано'
    else persist()
  }catch{
    $('status').textContent=key?'Проверьте ссылку и обновите страницу':'Не удалось загрузить витрину. Обновите страницу.'
  }finally{
    busy=false
    $('rows').inert=false
    update()
  }
}
$('search').oninput=search
$('publish').onclick=()=>{
  for(const d of drafts.filter(publishable)){
    if(model.companies.some(c=>!removed.has(c.id)&&c.name.trim().toLowerCase()===d.name.trim().toLowerCase()))return alert('Компания уже опубликована — '+d.name)
    if(!model.categories.some(c=>c.id===d.cat))return alert('Выберите категорию')
    if(d.site&&(!/^https?:\/\//i.test(d.site)||!URL.canParse(d.site)))return alert('Проверьте адрес сайта компании «'+d.name+'»')
  }
  for(const [cell,{index,key,value}] of edits){
    if(removed.has(model.companies[index].id))continue
    if((required.includes(key)&&!value)||(key==='site'&&value&&(!/^https?:\/\//i.test(value)||!URL.canParse(value)))){
      $('search').value=''
      search()
      cell.firstChild.focus()
      $('status').textContent=key==='site'?'Укажите адрес с https:// или очистите ячейку':'Заполните обязательное поле'
      return
    }
  }
  $('deletions').hidden=!removed.size
  $('deletions').replaceChildren(...model.companies.filter(c=>removed.has(c.id)).map(c=>{
    const li=document.createElement('li')
    li.textContent='Удалить «'+c.name+'»'
    return li
  }))
  $('submit').textContent=removed.size?'Удалить и опубликовать':'Опубликовать'
  $('summary').textContent='Тестовая витрина'+' · Новых компаний — '+drafts.filter(publishable).length+' · Правок — '+activeEdits().length+' · Останется в черновиках — '+drafts.filter(d=>!publishable(d)).length
  $('error').textContent=''
  dialog.showModal()
  $('cancel').focus()
}
$('cancel').onclick=()=>dialog.close()

dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  busy=true
  $('submit').disabled=$('cancel').disabled=true
  $('submit').textContent='Отправка…'
  $('error').textContent=''
  try{
    const result=await api(version+'/publish',{
      rev:shared.rev,publishedRev,
      selected:drafts.filter(publishable).map(d=>d.uid),
      removed:[...removed],
      edits:activeEdits().map(({index,key,value})=>({id:model.companies[index].id,key,value}))
    })
    const previous=new Map(model.companies.map(c=>[c.id,c]))
    model.companies=result.companies.map(c=>({...previous.get(c.id),...c}))
    publishedRev=result.publishedRev
    shared=snapshot(result)
    drafts=result.rows
    chosen.clear()
    removed.clear()
    edits.clear()
    draw()
    dialog.close()
    $('status').textContent='Опубликовано'
  }catch(err){
    $('error').textContent=({
      403:'Проверьте закрытую ссылку.',
      409:'Данные изменились. Скопируйте свои правки и обновите страницу.',
      400:'Проверьте обязательные поля, категории и ссылки.',
      422:'Название компании повторяется.',
      413:'Слишком большой объём данных.'
    })[err.status]||'Не удалось подтвердить публикацию. Проверьте витрину перед повторной отправкой.'
  }finally{
    busy=false
    $('submit').disabled=$('cancel').disabled=false
    $('submit').textContent=removed.size?'Удалить и опубликовать':'Опубликовать'
    update()
  }
}
window.onbeforeunload=e=>{if(removed.size||edits.size||dirtyShared()){e.preventDefault();e.returnValue=true}}
window.addEventListener("DOMContentLoaded",load)
