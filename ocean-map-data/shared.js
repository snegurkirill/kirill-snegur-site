'use strict'
const key=new URLSearchParams(location.hash.slice(1)).get('team')
const chosen=new Set()
const publishable=d=>ready(d)&&(!shared||chosen.has(d))
let shared=null,timer,syncing=false
const dirtyShared=()=>shared&&JSON.stringify(drafts)!==shared.base
async function api(list,body){
  const res=await fetch('https://ocean-table-sync-snegur.twinklingstoat16.chatgpt.site/'+list,{
    method:body?'PUT':'GET',headers:{'X-Team':key,'Content-Type':'application/json'},
    body:body&&JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'
  })
  if(!res.ok)throw Object.assign(Error('Ошибка синхронизации '+res.status),{status:res.status})
  return res.json()
}
function snapshot(data){return {rev:data.rev,base:JSON.stringify(data.rows)}}
function schedule(){
  clearTimeout(timer)
  if(dirtyShared()){
    $('status').textContent='Сохранение…'
    timer=setTimeout(sync,750)
  }
}
async function saveTeam(){
  const state=shared,base=JSON.stringify(drafts)
  const {rev}=await api(version,{rev:state.rev,rows:JSON.parse(base)})
  if(shared!==state)return
  shared={rev,base}
  $('status').textContent='Сохранено'
  if(dirtyShared())schedule()
}
function reconcile(remote){
  const nextState=snapshot(remote)
  const base=new Map(JSON.parse(shared.base).map(r=>[r.uid,r]))
  const merged=new Map(remote.rows.map(r=>[r.uid,r]))
  let conflict=false
  for(const local of drafts){
    const old=base.get(local.uid),other=merged.get(local.uid)
    base.delete(local.uid)
    if(!old){merged.set(local.uid,local);continue}
    const changed=columns.map(([field])=>field).filter(k=>old[k]!==local[k])
    if(!changed.length)continue
    if(!other||changed.some(k=>other[k]!==old[k]&&other[k]!==local[k])){
      const uid=crypto.randomUUID()
      merged.set(uid,{...local,uid})
      conflict=true
    }else for(const k of changed)other[k]=local[k]
  }
  for(const [id,old] of base){
    const other=merged.get(id)
    if(!other||columns.every(([k])=>old[k]===other[k]))merged.delete(id)
    else conflict=true
  }
  shared=nextState
  drafts=[...merged.values()]
  chosen.clear()
  $('rows').querySelectorAll('.draft').forEach(row=>row.remove())
  drafts.forEach(addDraft)
  search()
  schedule()
  if(conflict)alert('Одну строку изменили одновременно. Сохранены обе версии изменений. Проверьте список.')
}
async function sync(){
  if(!shared||busy||syncing||document.querySelector('dialog[open]'))return
  syncing=true
  update()
  const state=shared
  try{
    if(dirtyShared()){
      try{await saveTeam();return}catch(e){if(e.status!==409)throw e}
    }
    const remote=await api(version)
    if(shared!==state||busy||document.querySelector('dialog[open]'))return
    if(remote.rev!==state.rev){
      if(document.activeElement.closest('.draft')){
        $('status').textContent='Обновим после выхода из строки'
        return
      }
      reconcile(remote)
      if(remote.publishedRev!==publishedRev&&!removed.size&&!edits.size){
        const current=shared
        const live=await readShowcase(version,model.companies)
        if(shared===current&&!busy&&!removed.size&&!edits.size&&!document.activeElement.closest('td')&&!document.querySelector('dialog[open]')){
          model.companies=live.companies
          publishedRev=live.publishedRev
          draw()
        }
      }
    }
    if(!dirtyShared())$('status').textContent='Синхронизировано'
  }catch(e){if(shared===state)$('status').textContent='Нет синхронизации. Повторяем…'}
  finally{syncing=false;update()}
}
if(key)setInterval(sync,5000)
window.addEventListener('hashchange',()=>{if(new URLSearchParams(location.hash.slice(1)).get('team')!==key)location.reload()})
