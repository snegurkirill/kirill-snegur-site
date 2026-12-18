'use strict';
const Canvas=(()=>{
  const W=1080,H=1440;
  const box=(x,y,w,h)=>({x,y,w,h});
  const styles={
    heading:['ONY One',75,.89,-.025],
    sans:['ONY One',45,1.26,-.04],
    body:['Spectral',45,1.27,-.036],
    quote:['ONY One',47,1.19,-.04],
    italic:['Spectral',40,1.22,-.04,'italic'],
    caption:['ONY One',25,1.24,-.015]
  };
  function font(ctx,kind,size) {
    const [family,,,tracking,style='normal']=styles[kind];
    ctx.font=style+' 400 '+size+'px "'+family+'", sans-serif';
    ctx.letterSpacing=size*tracking+'px';
    ctx.textBaseline='alphabetic';
  }
  function wrap(ctx,str,width) {
    const lines=[];
    for (const paragraph of str.trim().split(/\r?\n|\u2028/)) {
      let line='';
      for (const word of paragraph.trim().split(/[ \t]+/)) {
        const next=line?line+' '+word:word;
        if (ctx.measureText(next).width<=width) {line=next;continue}
        if (line) lines.push(line);
        line=word;
        if (ctx.measureText(word).width>width) {
          line='';
          for (const letter of word) {
            if (line && ctx.measureText(line+letter).width>width) {lines.push(line);line=''}
            line+=letter;
          }
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function measure(ctx,items,width,maxHeight,scale=1) {
    if (!items.length || width<=0 || maxHeight<=0) return {blocks:[],h:0};
    function compose(factor) {
      let h=0;
      const blocks=[];
      for (const {type,value} of items) {
        if (!value.trim()) continue;
        const size=styles[type][1]*factor;
        font(ctx,type,size);
        const lines=wrap(ctx,value,width);
        const step=size*styles[type][2];
        if (blocks.length) h+=36*factor;
        blocks.push({type,size,lines,step,offset:h});
        h+=lines.length*step;
      }
      return {blocks,h};
    }
    let result=compose(scale);
    if (result.h<=maxHeight) return result;
    let low=0,high=scale;
    for (let n=0;n<11;n++) {
      const mid=(low+high)/2;
      if (compose(mid).h<=maxHeight) low=mid;
      else high=mid;
    }
    return compose(low);
  }
  function type(ctx,composition,x,y,width,color,align='left',highlight=false) {
    ctx.save();
    ctx.textAlign=align;
    const start=x+width*({left:0,center:.5,right:1})[align];
    for (const {type,size,step,lines,offset} of composition.blocks) {
      font(ctx,type,size);
      lines.forEach((line,i)=>{
        const baseline=y+offset+step*(i+.5)+size*.33;
        if (highlight && !i) {
          ctx.fillStyle='#b4c9ff';
          ctx.fillRect(x,baseline-size*.79,ctx.measureText(line).width,size*1.03);
        }
        ctx.fillStyle=highlight && !i?'#111':color;
        ctx.fillText(line,start,baseline,width);
      });
      highlight=false;
    }
    ctx.restore();
  }

  function crop(img,p,r) {
    const bounds=Cards.assets[p.src];
    const [sx,sy,sw,sh]=bounds?.length===5?bounds.slice(1):[0,0,img.naturalWidth,img.naturalHeight];
    const scale=Math.max(r.w/sw,r.h/sh)*p.zoom;
    const dx=Math.max(0,sw*scale-r.w),dy=Math.max(0,sh*scale-r.h);
    return {dx,dy,source:[sx+dx*p.x/scale,sy+dy*p.y/scale,r.w/scale,r.h/scale]};
  }
  function photo(ctx,item,r,regions) {
    if (!item.img?.naturalWidth || r.w<=0 || r.h<=0) return;
    const {dx,dy,source}=crop(item.img,item.p,r);
    ctx.drawImage(item.img,...source,r.x,r.y,r.w,r.h);
    regions?.push({...r,index:item.index,dx,dy});
  }
  function thumb(canvas,img,p) {
    photo(canvas.getContext('2d'),{img,p},box(0,0,canvas.width,canvas.height));
  }
  function symbol(ctx,x,y,w) {
    const h=w*.195;
    ctx.beginPath();
    ctx.moveTo(x,y+h);ctx.lineTo(x,y);ctx.lineTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);
    ctx.ellipse(x+w*.75,y+h,w*.25,h,0,Math.PI,2*Math.PI);
    ctx.stroke();
  }
  function arch(ctx,x,y,w,h) {
    const depth=h*.263;
    ctx.beginPath();ctx.moveTo(x,y+depth);ctx.lineTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+depth);
    ctx.moveTo(x+w,y+h-depth);ctx.ellipse(x+w/2,y+h-depth,w/2,depth,0,0,Math.PI);
    ctx.stroke();
  }
  function guides(ctx,m,gap) {
    const w=(W-2*m+gap)/6,h=(H-2*m+gap)/6;
    ctx.beginPath();
    for(let i=0;i<6;i++) {
      ctx.rect(m+i*w,m,w-gap,H-2*m);
      ctx.rect(m,m+i*h,W-2*m,h-gap);
    }
    ctx.lineWidth=5;ctx.strokeStyle='#0004';ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#fffC';ctx.stroke();
  }
  function caption(ctx,value,w,h) {
    return measure(ctx,[{type:'caption',value}],w,h);
  }
  function mosaic(ctx,items,r,gap,bg,regions,margin) {
    if (!items.length) return;
    const cols=Math.ceil(Math.sqrt(items.length)),rows=Math.ceil(items.length/cols);
    const space=Math.min(gap,r.w/(2*cols),r.h/(2*rows));
    const height=(r.h+space)/rows-space;
    items.forEach((item,i)=>{
      const row=Math.floor(i/cols),col=i%cols,count=Math.min(cols,items.length-row*cols);
      const width=(r.w+space)/count-space;
      const x=r.x+col*(width+space),y=r.y+row*(height+space);
      const inset=bg?Math.min(margin,width*.1,height*.1):0;
      const label=caption(ctx,item.p.caption,width-2*inset,height*.27);
      const reserve=bg||!label.h?0:label.h+Math.min(14,height*.04);
      photo(ctx,item,box(x,y,width,height-reserve),regions);
      if (label.h) {
        const color=item.p.src==='courtyard'?'#175f82':'#ffffffce';
        type(ctx,label,x+inset,bg?y+inset-5:y+height-label.h,width-2*inset,bg?color:'#818b90');
      }
    });
  }
  function illustrations(ctx,items,r,gap,regions,first) {
    if (items.length===1) {
      const item=items[0];
      const label=caption(ctx,item.p.caption,r.w,r.h*.25);
      const height=Math.min(r.h-(label.h?label.h+16:0),r.w*.68);
      photo(ctx,item,box(r.x,r.y,r.w,height),regions);
      type(ctx,label,r.x,r.y+height+14,r.w,'#818b90',first?'right':'left');
      return;
    }
    if (items.length===2 && !first) {
      const narrow=items[0].p.src==='glass';
      const left=(r.w-gap)*(narrow?.39:.5);
      items.forEach((item,i)=>{
        const w=i?r.w-left-gap:left,x=i?r.x+left+gap:r.x;
        const label=caption(ctx,item.p.caption,w,r.h*.25);
        const height=Math.min(r.h-(label.h?label.h+10:0),narrow?(i?r.h:w*.86):i?w*1.333:w*1.875);
        const y=r.y+r.h-height;
        photo(ctx,item,box(x,y,w,height),regions);
        type(ctx,label,x,y-label.h-9,w,'#818b90');
      });
      return;
    }
    mosaic(ctx,items,r,gap,false,regions,0);
  }

  function quotation(ctx,items,texts,r,ink,centered,regions) {
    // In the source interviews, the portrait and its byline follow the quote.
    const inset=centered?r.w*.09:0;
    const w=r.w-2*inset,x=r.x+inset;
    const size=Math.min(122,r.h*.14);
    const label=caption(ctx,items[0].p.caption,centered?w:w-size-24,r.h*.1);
    const byline=centered?size+label.h+16:Math.max(size,label.h);
    const body=measure(ctx,texts,w,r.h-byline-40);
    const y=centered?r.y+(r.h-body.h-byline-40)/2:r.y;
    type(ctx,body,x,y,w,ink,centered?'center':'left');
    const px=centered?W/2-size/2:x,py=y+body.h+40;
    ctx.save();ctx.beginPath();
    ctx.arc(px+size/2,py+size/2,size/2,0,Math.PI*2);ctx.clip();
    photo(ctx,items[0],box(px,py,size,size),regions);
    ctx.restore();
    if (centered) type(ctx,label,x,py+size+16,w,ink,'center');
    else type(ctx,label,x+size+24,py+(size-label.h)/2,w-size-24,ink);
  }

  function paint(canvas,c,images,margin,index,total,grid=false) {
    if (c.original) {
      const old=c.original;
      const lookup=src=>images[c.photos.findIndex(p=>p.src===src)];
      Art.paint(canvas,old,index,total,lookup(old.src),grid,{secondary:lookup(old.secondary),avatar:lookup(old.avatar)});
      return [];
    }
    const ctx=canvas.getContext('2d'),regions=[];
    ctx.save();ctx.scale(canvas.width/W,canvas.height/H);
    ctx.imageSmoothingQuality='high';
    const items=c.photos.map((p,index)=>({p,index,img:images[index]}));
    const background=items.filter(({p})=>p.mode==='background');
    const inside=items.filter(({p})=>p.mode==='grid');
    const variant=c.layout;
    const dark=background.length || (variant==='frame' && !c.texts.some(t=>t.type==='italic')) || ['dark','signal','gate','names','window','quote','cover'].includes(variant);
    const ink=dark?'#fff':'#111';
    ctx.fillStyle=dark?'#101010':variant==='center'?'#b4c9ff':'#fff';
    ctx.fillRect(0,0,W,H);
    const m=margin,gap=m===50?12:20,w=W-2*m;
    const bottom=H-m-(c.footer?80:0);
    const capHeight=background.length?Math.max(...background.slice(0,Math.ceil(Math.sqrt(background.length))).map(({p})=>
      caption(ctx,p.caption,W/Math.ceil(Math.sqrt(background.length))-2*m,H*.27).h)):0;
    const y=m+(variant==='cover'?4:-9)+(capHeight?capHeight+22:0);
    const room=bottom-y;
    mosaic(ctx,background,box(0,0,W,H),0,true,regions,m);
    if (background.length && c.texts.some(t=>t.value.trim()) && !capHeight && variant!=='cover') {
      const shade=ctx.createLinearGradient(0,0,0,H);
      shade.addColorStop(0,'#0006');shade.addColorStop(.6,'#0000');shade.addColorStop(1,'#0003');
      ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    }
    ctx.lineWidth=5;ctx.strokeStyle=ink;
    const mark=['signal','gate','names','wide'].includes(variant);
    const first=variant==='first'||variant==='wide';
    const captionRight=first && inside.length===1;
    const center=variant==='center'||variant==='frame';
    const blockHeight=room-(variant==='gate'?Math.min(room*.48,w*.42):mark?225:0);
    const cols=variant==='names' && c.texts.length;
    const texts=variant==='first'?c.texts.map(t=>t.type==='body'?{...t,type:'sans'}:t):c.texts;
    const scale=variant==='dark'?1.65:1;
    const content=measure(ctx,texts,w,inside.length?blockHeight*.63:center?room*.44:blockHeight,scale);
    const portrait=inside.length===1 && (center || variant==='quote');
    if (portrait) {
      const inset=variant==='frame'?room*.268:0;
      quotation(ctx,inside,texts,box(m,y+inset,w,room-2*inset),ink,center,regions);
    } else if (inside.length) {
      const available=blockHeight-content.h-(content.h?gap*2:0);
      let media=box(m,y+content.h+gap*2,w,available);
      let textY=y;
      if (first) {
        const target=w*.68+(inside.some(i=>i.p.caption)?94:0);
        const h=content.h?Math.min(available,target):blockHeight;
        media=box(m,Math.max(m,y),w,h);
        textY=Math.min(y+blockHeight-content.h,media.y+h+(captionRight?45:24));
      } else if (['window','corner'].includes(variant)) {
        const width=w*.64, height=Math.min(available,width*(variant==='corner'?.67:1.12));
        media=box(variant==='corner'?W-m-width:(W-width)/2,bottom-height,width,height);
      } else if (inside.length===1 && content.h) {
        media.y=Math.min(media.y+18,bottom-available+18);
        media.h=y+blockHeight-media.y;
      } else if (!content.h) media=box(m,Math.max(m,y),w,blockHeight-9);
      if (['window','corner','text','highlight'].includes(variant)) {
        mosaic(ctx,inside,media,gap,false,regions,0);
      } else illustrations(ctx,inside,media,gap,regions,first);
      type(ctx,content,m,textY,w,ink,'left',variant==='highlight');
    } else if (cols) {
      const width=(w-gap)/2;
      const columns=[c.texts.slice(0,1),c.texts.slice(1)];
      if (c.texts.length===1) {
        const words=c.texts[0].value.trim().split(/\s+/),mid=Math.ceil(words.length/2);
        columns[0]=[{...c.texts[0],value:words.slice(0,mid).join(' ')}];
        columns[1]=[{...c.texts[0],value:words.slice(mid).join(' ')}];
      }
      let factor=1.16;
      for (const {type,value} of c.texts) {
        font(ctx,type,styles[type][1]);
        for (const word of value.split(/\s+/)) {
          factor=Math.min(factor,(width-2)/Math.max(1,ctx.measureText(word).width));
        }
      }
      columns.forEach((list,i)=>{
        const t=measure(ctx,list,width,room*.42,Math.max(.66,factor));
        type(ctx,t,m+i*(width+gap),y,width,ink);
      });
    } else {
      const top=center?y+(room-content.h)/2:variant==='dark'?bottom-content.h:y;
      type(ctx,content,m,top,w,ink,center?'center':'left',variant==='highlight');
    }
    if (variant==='frame' && (!inside.length || portrait)) arch(ctx,m,y+9,w,room-9);
    if (mark) {
      const sy=variant==='wide'||inside.length?bottom-w*.195:Math.min(bottom-w*.195,Math.max(635,y+(cols?room*.42:content.h)+35));
      if (variant==='gate') {
        const h=room-blockHeight-25;
        const top=inside.length?bottom-h:Math.min(bottom-h,Math.max(560,y+content.h+30));
        ctx.beginPath();
        ctx.moveTo(m,top+h);ctx.lineTo(m,top+h*.2);ctx.lineTo(W-m,top+h*.2);ctx.lineTo(W-m,top+h);
        ctx.ellipse(W/2,top+h,w/2,h,0,0,Math.PI,true);ctx.stroke();
      } else symbol(ctx,m,sy,w);
    }
    if (c.footer) {
      ctx.lineWidth=4;
      ctx.strokeStyle=dark?'#fff':'#393939';
      symbol(ctx,m+1,H-m-29,146);
    }
    if (grid) guides(ctx,m,gap);
    ctx.restore();
    return regions;
  }

  // Small diagrams use the same positions and shapes as the editable layouts.
  function diagram(canvas,layout,active) {
    const ctx=canvas.getContext('2d');
    ctx.save();ctx.scale(.2,.2);
    ctx.fillStyle=ctx.strokeStyle=active?'#272727':'#ddd';
    ctx.lineWidth=11;
    const pic=(x,y,w,h)=>{
      ctx.save();ctx.globalAlpha=active?.18:.32;ctx.fillRect(x,y,w,h);
      ctx.globalAlpha=.6;ctx.beginPath();
      ctx.moveTo(x,y+h);ctx.lineTo(x+w*.41,y+h*.45);ctx.lineTo(x+w*.61,y+h*.69);
      ctx.lineTo(x+w*.77,y+h*.47);ctx.lineTo(x+w,y+h);ctx.fill();
      ctx.restore();
    };
    function lines(x,y,w,count,bold=false) {
      for(let i=0;i<count;i++) ctx.fillRect(x,y+i*(bold?70:51),w*(i===count-1?.69:1),bold?37:21);
    }
    if (Cards.background(layout)) pic(0,0,W,H);
    switch (layout) {
      case 'signal':lines(95,105,870,4,true);symbol(ctx,95,680,890);break;
      case 'gate':lines(95,105,870,4,true);ctx.strokeRect(95,630,890,296);
        ctx.beginPath();ctx.ellipse(540,926,445,385,0,Math.PI,2*Math.PI);ctx.stroke();break;
      case 'names':lines(95,105,398,2,true);lines(564,105,400,2,true);symbol(ctx,95,680,890);break;
      case 'wide':pic(95,105,890,614);lines(95,780,890,3,true);symbol(ctx,95,1130,890);break;
      case 'window':lines(95,105,890,3,true);pic(251,522,578,729);break;
      case 'dark':lines(95,1090,890,3,true);break;
      case 'cover':lines(95,105,890,3,true);break;
      case 'corner':lines(95,105,890,3,true);pic(407,850,578,420);break;
      case 'text':lines(95,105,890,8);lines(95,580,890,8);break;
      case 'highlight':lines(95,105,890,8);lines(95,580,890,6);ctx.fillStyle='#8cabe9';ctx.fillRect(95,248,790,42);break;
      case 'feature':lines(95,105,380,2);break;
      case 'first':pic(95,105,890,612);lines(95,809,890,7);break;
      case 'story':lines(95,105,890,6);pic(95,504,427,742);pic(555,729,430,517);break;
      case 'quote':lines(95,105,890,3,true);lines(95,396,890,5);break;
      case 'center':lines(200,510,680,4,true);lines(350,842,380,2);break;
      case 'frame':arch(ctx,95,105,890,1230);lines(220,595,640,4);break;
    }
    if (['quote','center','frame'].includes(layout)) {
      ctx.beginPath();ctx.arc(layout==='quote'?154:540,layout==='quote'?712:1030,56,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  return {paint,diagram,thumb};
})();
