'use strict'
;(async()=>{
  const {version,scripts}=document.currentScript.dataset
  try{
    const live=await readShowcase(version,window.OCEAN_MAP.companies)
    window.OCEAN_MAP.companies=live.companies
  }catch(error){console.warn('Используем резервную копию витрины',error)}
  for(const src of scripts.split(' ')){
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.onload=resolve
      script.onerror=reject
      script.src=src
      document.body.append(script)
    })
  }
  window.OS.start()
})()
