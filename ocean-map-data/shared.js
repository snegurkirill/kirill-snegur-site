'use strict'
let shared=null
const chosen=new Set()
const publishable=d=>ready(d)&&(!shared||chosen.has(d))
const dirtyShared=()=>shared&&shared.base!==JSON.stringify(drafts)
const localRows=()=>JSON.parse(localStorage.getItem(draftKey())||'[]')
const access=$('access')
const repo='https://api.github.com/repos/snegurkirill/ocean'

async function requestDrafts(token,path='',body){
  const res=await fetch(repo+path,{
    method:body?'PUT':'GET',cache:'no-store',redirect:'error',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:body&&JSON.stringify(body)
  })
  if([409,422].includes(res.status))throw Error('Другой редактор уже сохранил изменения. Скачайте свои строки и обновите список.')
  if(!res.ok)throw Error('GitHub '+res.status+'. Проверьте доступ к ocean и право записи Contents.')
  return res.json()
}
const pathForDrafts=()=>'/contents/data/drafts/'+version+'.json'
async function checkPrivate(token){
  if(!(await requestDrafts(token)).private)throw Error('Общие черновики доступны только в закрытом репозитории.')
}
async function fetchDrafts(token){
  await checkPrivate(token)
  const file=await requestDrafts(token,pathForDrafts()+'?ref=main')
  if(!file.content)throw Error('Не удалось прочитать файл черновиков.')
  return file
}
function refreshDraftRows(){
  chosen.clear()
  $('rows').querySelectorAll('.draft').forEach(row=>row.remove())
  drafts.forEach(addDraft)
  $('search').value=''
  search()
  update()
}
function sharedControls(){
  $('team').disabled=busy||!model
  $('team').textContent=shared?'Общие · Выйти':'Общие черновики'
  $('teamTools').hidden=!shared
  $('saveTeam').disabled=!dirtyShared()
  $('exportTeam').hidden=!dirtyShared()
}
function lock(flag){
  busy=flag
  document.querySelector('main').inert=flag
  update()
}
async function connect(token){
  const file=await fetchDrafts(token)
  const rows=JSON.parse(decode(file.content))
  if(!Array.isArray(rows)||!rows.every(d=>columns.every(([k])=>typeof d?.[k]==='string')))throw Error('Проверьте формат общих черновиков.')
  drafts=rows
  shared={token,sha:file.sha,base:JSON.stringify(rows)}
  refreshDraftRows()
  $('status').textContent='Общих черновиков — '+drafts.length
}
async function saveTeam(){
  await checkPrivate(shared.token)
  const content=JSON.stringify(drafts,null,2)+'\n'
  if(new TextEncoder().encode(content).length>1000000)throw Error('Объём черновиков превышает 1 МБ.')
  const result=await requestDrafts(shared.token,pathForDrafts(),{
    message:'Обновить общие черновики '+version,branch:'main',sha:shared.sha,content:encode(content)
  })
  shared.sha=result.content.sha
  shared.base=JSON.stringify(drafts)
  $('status').textContent='Общие черновики сохранены'
}
$('team').onclick=()=>{
  if(!shared){
    try{
      if(JSON.stringify(localRows())!==JSON.stringify(drafts))throw Error()
    }catch{return alert('Сначала сохраните личные черновики в браузере.')}
    $('accessError').textContent=''
    access.showModal()
    return
  }
  if(dirtyShared()&&!confirm('Выйти без сохранения общих правок?'))return
  const rows=localRows()
  shared=null
  drafts=rows
  refreshDraftRows()
  $('status').textContent='Личные черновики'
}
$('closeAccess').onclick=()=>access.close()
access.onclose=()=>{$('teamToken').value=''}
access.oncancel=e=>{if(busy)e.preventDefault()}
access.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const token=$('teamToken').value.trim()
  $('teamToken').value=''
  lock(true)
  access.inert=true
  $('accessError').textContent='Загрузка…'
  try{await connect(token);access.close()}
  catch(error){$('accessError').textContent=error.message}
  finally{access.inert=false;lock(false)}
}
$('copyTeam').onclick=()=>{
  const names=new Set([...drafts,...model.companies].map(d=>d.name.trim().toLowerCase()))
  const rows=localRows().filter(d=>d.name.trim()&&!names.has(d.name.trim().toLowerCase()))
  if(!rows.length)return alert('Нет новых личных черновиков с названием.')
  if(!confirm('Скопировать личные черновики с названием в общие ('+rows.length+')? После сохранения их увидят участники ocean.'))return
  for(const d of rows){drafts.push(d);addDraft(d)}
  $('search').value=''
  search()
  persist()
  update()
}
$('exportTeam').onclick=()=>{
  const a=document.createElement('a')
  const csv=Readers.Papa.unparse({
    fields:columns.map(([,title])=>title),
    data:drafts.map(row=>columns.map(([key])=>row[key]))
  },{escapeFormulae:true})
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
  a.download=version+'-drafts.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('reloadTeam').onclick=async()=>{
  if(dirtyShared()&&!confirm('Заменить несохранённые изменения общей версией?'))return
  lock(true)
  try{await connect(shared.token)}catch(error){alert(error.message)}finally{lock(false)}
}
$('saveTeam').onclick=async()=>{
  lock(true)
  try{await saveTeam()}catch(error){alert(error.message)}finally{lock(false)}
}
