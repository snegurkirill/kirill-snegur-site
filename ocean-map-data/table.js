'use strict'
const $ = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const colors = ['#dcebf7','#f8e3cf','#dff0e5','#efe2f8','#fbe3e4','#eceae6','#dce9fa','#fff0cd','#f6dfec','#e5ebd4','#e9e5fa']
const columns = [
  ['name','Название','Aa',23], ['cat','Категория','◉',19],
  ['full','Полное название','≡',26], ['description','Описание','≡',30], ['site','Сайт','↗',20]
]
let source, model, version, busy = false
const edits = new Map()
const endpoint = () => 'https://api.github.com/repos/snegurkirill/kirill-snegur-site/contents/'+version+'/data.js'
const decode = content => new TextDecoder().decode(Uint8Array.from(atob(content), c=>c.charCodeAt(0)))
const encode = text => btoa(Array.from(new TextEncoder().encode(text), n=>String.fromCharCode(n)).join(''))
const format = data => JSON.stringify(data,null,1)

function update(){
  $('publish').disabled = busy || !edits.size
  $('publish').textContent = 'Опубликовать'+(edits.size?' · '+edits.size:'')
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
  const fields = columns.filter(([key])=>model.companies.some(c=>key in c))
  $('head').replaceChildren()
  $('rows').replaceChildren()
  for(const [key,title,icon,width] of [['id','№',''],...fields]){
    const th = document.createElement('th')
    th.textContent = title
    th.dataset.icon = icon
    if(width){ const ratio=width / fields.reduce((sum,f)=>sum+f[3],0); th.style.width='calc('+ratio*100+'% - '+ratio*48+'px)' }
    $('head').append(th)
  }
  model.companies.forEach((company,index)=>{
    const row = $('rows').insertRow()
    row.insertCell().textContent = company.id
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
  search()
  update()
}
async function load(){
  const selected = $('version').value
  if(edits.size&&!confirm('Отменить правки и открыть другую карту?')){
    $('version').value=version
    return
  }
  $('version').disabled=true
  $('rows').inert=true
  busy=true
  update()
  $('status').textContent='Загрузка…'
  try{
    const res=await fetch('../'+selected+'/data.js',{cache:'no-store'})
    if(!res.ok)throw Error()
    const text=await res.text()
    const data=JSON.parse(text.split('window.OCEAN_MAP = ')[1].replace(/;\s*$/,''))
    if(!text.includes(format(data)))throw Error()
    version=selected
    source=text
    model=data
    edits.clear()
    $('search').value=''
    draw()
    $('status').textContent=''
  }catch{
    if(version)$('version').value=version
    $('status').textContent='Не удалось загрузить карту. Обновите страницу.'
  }finally{
    busy=false
    $('rows').inert=false
    $('version').disabled=false
    update()
  }
}
$('search').oninput=search
$('version').onchange=load
$('publish').onclick=()=>{
  for(const [cell,{key,value}] of edits){
    if((key==='name'&&!value)||(key==='site'&&value&&(!/^https?:\/\//i.test(value)||!URL.canParse(value)))){
      $('search').value=''
      search()
      cell.firstChild.focus()
      $('status').textContent=key==='name'?'Укажите название':'Укажите адрес с https:// или очистите ячейку'
      return
    }
  }
  $('summary').textContent=$('version').selectedOptions[0].text+' · Изменено ячеек — '+edits.size
  $('error').textContent=''
  dialog.showModal()
  $('token').focus()
}
$('cancel').onclick=()=>dialog.close()
dialog.onclose=()=>{$('token').value=''}
dialog.oncancel=e=>{if(busy)e.preventDefault()}
dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  busy=true
  const headers={Authorization:'Bearer '+$('token').value.trim(),'Content-Type':'application/json'}
  $('token').value=''
  $('submit').disabled=$('cancel').disabled=true
  $('submit').textContent='Отправка…'
  $('error').textContent=''
  const conflict='Файл уже изменён. Скопируйте свои правки и обновите страницу.'
  try{
    const api=async options=>{
      const response=await fetch(endpoint(),{headers,cache:'no-store',redirect:'error',...options})
      if([409,422].includes(response.status))throw Error(conflict)
      if(!response.ok)throw Error('GitHub ('+response.status+'). Проверьте токен и право записи.')
      return response.json()
    }
    const current=await api({})
    if(decode(current.content)!==source)throw Error(conflict)
    const next=structuredClone(model)
    for(const {index,key,value} of edits.values())next.companies[index][key]=value
    const text=source.replace(format(model),()=>format(next))
    await api({method:'PUT',body:JSON.stringify({
      message:'Обновить карточки организаций в '+version,branch:'main',sha:current.sha,content:encode(text)
    })})
    source=text
    model=next
    edits.clear()
    draw()
    dialog.close()
    $('status').textContent='Записано в GitHub. Дождитесь сборки сайта.'
  }catch(err){
    $('error').textContent=err.message
  }finally{
    busy=false
    $('submit').disabled=$('cancel').disabled=false
    $('submit').textContent='Опубликовать'
    update()
  }
}
window.onbeforeunload=e=>{if(edits.size){e.preventDefault();e.returnValue=true}}
load()
