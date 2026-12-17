const Files = (() => {
  function readDraft() {
    return new Promise((resolve,reject)=>{
      const open = indexedDB.open('instagram-cards',1);
      open.onupgradeneeded = () => open.result.createObjectStore('projects');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction('projects').objectStore('projects').get('current');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve({
          draft: request.result,
          save(project) {
            return new Promise((done,fail)=>{
              const tx = db.transaction('projects','readwrite');
              tx.objectStore('projects').put(project,'current');
              tx.oncomplete = done;
              tx.onabort = () => fail(tx.error);
            });
          }
        });
      };
    });
  }

  function download(blob,name) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }
  async function importPhoto(file) {
    if (!/^image\/(png|jpeg|webp|avif|gif)$/.test(file.type)) throw Error('Unsupported file');
    const bitmap = await createImageBitmap(file);
    const factor = Math.min(1,2880/Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width*factor));
    canvas.height = Math.max(1,Math.round(bitmap.height*factor));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    bitmap.close();
    return canvas.toDataURL(file.type==='image/jpeg' ? 'image/jpeg' : 'image/webp',.94);
  }

  // ZIP store mode. Image data is already compressed by the canvas encoder.
  const table = Uint32Array.from({length:256},(_,n)=>{
    for (let bit=0;bit<8;bit++) n = n & 1 ? 0xedb88320 ^ (n>>>1) : n>>>1;
    return n;
  });
  async function zip(files) {
    const data = [], directory = [];
    let offset = 0, length = 0;
    for (const [file,blob] of files) {
      const name = new TextEncoder().encode(file);
      let crc = -1;
      for (const byte of new Uint8Array(await blob.arrayBuffer())) crc = table[(crc^byte)&255] ^ (crc>>>8);
      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0,0x04034b50,true);
      header.setUint16(4,20,true);
      header.setUint16(12,33,true);
      header.setUint32(14,~crc,true);
      header.setUint32(18,blob.size,true);
      header.setUint32(22,blob.size,true);
      header.setUint16(26,name.length,true);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0,0x02014b50,true);
      entry.setUint16(4,20,true);
      new Uint8Array(entry.buffer,6,26).set(new Uint8Array(header.buffer,4));
      entry.setUint32(42,offset,true);
      directory.push(entry,name);
      data.push(header,name,blob);
      length += entry.byteLength+name.length;
      offset += header.byteLength+name.length+blob.size;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0,0x06054b50,true);
    end.setUint16(8,files.length,true);
    end.setUint16(10,files.length,true);
    end.setUint32(12,length,true);
    end.setUint32(16,offset,true);
    return new Blob([...data,...directory,end],{type:'application/zip'});
  }

  async function exportCards(project,indices,format,loadImage,progress) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1440;
    const files = [];
    for (const i of indices) {
      const card = project.cards[i];
      progress(files.length+1,indices.length);
      const [photo,secondary,avatar] = await Promise.all([card.src,card.secondary,card.avatar].map(src=>src?loadImage(src):null));
      Art.paint(canvas,card,i,project.cards.length,photo,false,{secondary,avatar});
      const blob = await new Promise(resolve=>canvas.toBlob(resolve,format==='png' ? 'image/png' : 'image/jpeg',.95));
      if (!blob) throw Error('Encoding failed');
      files.push([String(i+1).padStart(2,'0')+'.'+format,blob]);
    }
    if (files.length===1) download(files[0][1],project.name+'-'+files[0][0]);
    else download(await zip(files),project.name+'.zip');
  }
  return {readDraft,download,importPhoto,exportCards};
})();
