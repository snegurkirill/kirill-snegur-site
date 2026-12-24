'use strict'
window.readShowcase=async function(version,base){
  const url='https://ocean-table-sync-snegur.twinklingstoat16.chatgpt.site/'+version+'/published'
  const response=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
  if(!response.ok)throw Error('Не удалось загрузить публикацию')
  const result=await response.json()
  const original=new Map(base.map(c=>[c.id,c]))
  result.companies=result.companies.map(c=>({...original.get(c.id),...c}))
  return result
}
