// The working area is 880 × 1240. A footer or a frame reserves space before
// the percentage split. One shared layout pass serves preview, crop and export.
const Editorial = (() => {
  const box=(x,y,w,h)=>({x,y,w,h});
  const alignOffset={left:0,center:.5,right:1};
  const bleed=c=>['background','overlay'].includes(c.flow);
  function zones(c,image) {
    const [photo,text]=c.ratio.map(v=>v/100);
    const top=c.footer==='top'?170:100;
    const bottom=c.footer==='bottom' || c.footer==='topline' || c.number?1270:1340;
    const area=box(100,top,880,bottom-top);
    const {x,y,w,h}=area;
    let flow=c.flow;
    if (flow==='auto') {
      const length=c.parts.reduce((n,p)=>n+p.a.length+p.b.length,0);
      flow=image && image.naturalWidth<image.naturalHeight && length<260 && photo<=.6 && text>=.3 ? 'left' : length>260?'below':'above';
    }
    const side=flow==='left'||flow==='right';
    const gap=photo && text && !bleed(c)?20:0;
    const span=(side?w:h)-gap;
    const ph=span*photo, th=span*text;
    let media=null, copy=box(x,y,w,th);
    if (bleed(c)) {
      media=box(0,0,1080,1440);
      if (flow==='overlay') copy.y=bottom-th;
    } else if (side) {
      media=box(flow==='left'?x:x+w-ph,y,ph,h);
      copy=box(flow==='left'?x+ph+gap:x,y,th,h);
    } else if (flow==='catalog') {
      // Table and description share the text budget; two fixed gutters.
      const unit=h-40;
      const header=Math.min(unit*text*.56,85+70*c.parts.filter(p=>p.kind==='fact').length);
      media=box(x,y+header+20,w,unit*photo);
      copy=box(x,y,w,unit*text);
      return {area,media,copy,header,flow};
    } else if (photo) {
      const first=flow==='above';
      const inset=['inset','corner'].includes(flow) && photo<=.5 && text+photo*880/580<=1.001;
      const mw=inset?580:w;
      const mh=ph*w/mw;
      media=box(mw===w?x:flow==='corner'?x+w-mw:x+150,first?y:bottom-mh,mw,mh);
      if (first) copy.y=y+ph+gap;
    } else {
      if (flow==='center') copy.y+=(h-th)/2;
      if (flow==='end') copy.y+=h-th;
    }
    return {area,media,copy,flow};
  }
  function frames(c,media) {
    if (!media || !media.w || !media.h) return [];
    if (!c.pair) return [media];
    const {x,y,w,h}=media;
    if (h>w*1.35) return [box(x,y,w,(h-20)/2),box(x,y+(h+20)/2,w,(h-20)/2)];
    const first=w===880?580:(w-20)*.65;
    return [box(x,y,first,h),box(x+first+20,y,w-first-20,h)];
  }
  function crop(c,image,rect=frames(c,zones(c,image).media)[0]) {
    const factor=Math.max(rect.w/image.width,rect.h/image.height)*c.scale;
    const w=image.width*factor,h=image.height*factor;
    const extraX=w-rect.w,extraY=h-rect.h;
    return {rect,w,h,extraX,extraY,x:rect.x-extraX*c.x,y:rect.y-extraY*c.y};
  }
  function picture(ctx,c,img,r,circle=false) {
    if (!img?.naturalWidth || !r || r.w<=0 || r.h<=0) return;
    const pos=crop(c,img,r);
    ctx.save();
    ctx.beginPath();
    if (circle) ctx.arc(r.x+r.w/2,r.y+r.h/2,r.w/2,0,Math.PI*2);
    else ctx.rect(r.x,r.y,r.w,r.h);
    ctx.clip();
    ctx.drawImage(img,pos.x,pos.y,pos.w,pos.h);
    ctx.restore();
  }

  // Wrap styled runs as words. The same measured widths drive highlights,
  // alignment and the cursor, including Cyrillic and non-breaking spaces.
  function set(ctx,style,bold) {
    const {family,size,italic}=style;
    ctx.font=(italic?'italic ':'')+(bold?'700 ':'400 ')+size+'px "'+family+'", sans-serif';
    ctx.letterSpacing=-size*(family==='Spectral'?.028:.038)+'px';
    ctx.textBaseline='alphabetic';
    ctx.textAlign='left';
  }
  function wrap(ctx,value,width,style) {
    const rows=[];
    let bold=false,highlight=false,space=false;
    let row={runs:[],w:0};
    function newline() {rows.push(row);row={runs:[],w:0};space=false}
    function push(s,advance) {
      row.runs.push({s,bold:style.bold||bold,highlight,advance});
      row.w+=advance;
    }
    for (const word of value.trim().split(/(\*\*|==|\n|[ \t]+)/)) {
      if (!word) continue;
      if (word==='**') {bold=!bold;continue}
      if (word==='==') {highlight=!highlight;continue}
      if (word==='\n') {newline();continue}
      if (/^[ \t]/.test(word)) {space=true;continue}
      set(ctx,style,style.bold||bold);
      const advance=ctx.measureText(word).width;
      const gap=space && row.runs.length?ctx.measureText(' ').width:0;
      if (row.w && row.w+gap+advance>width && (space || advance>width)) newline();
      if (gap && row.w) push(' ',gap);
      if (advance<=width) {
        if (row.w+advance>width) newline();
        push(word,advance);
      } else {
        for (const ch of word) {
          const n=ctx.measureText(ch).width;
          if (row.w && row.w+n>width) newline();
          push(ch,n);
        }
      }
      space=false;
    }
    if (row.runs.length) newline();
    return rows;
  }
  function paragraph(ctx,c,value,width,style) {
    const rows=wrap(ctx,value,width,style);
    const line=style.size*style.leading;
    const h=rows.length*line;
    return {h,draw(x,y) {
      ctx.save();
      ctx.globalAlpha=style.muted?.73:1;
      rows.forEach((row,i)=>{
        let left=x+(width-row.w)*alignOffset[style.align||c.align];
        const baseline=y+line*(i+.5)+style.size*.33;
        for (const run of row.runs) {
          set(ctx,style,run.bold);
          if (run.highlight) {
            ctx.fillStyle=c.paper.toLowerCase()==='#b4c9ff'?'#ffeb99':'#b4c9ff';
            ctx.fillRect(left,baseline-style.size*.8,run.advance+.6,style.size);
          }
          ctx.fillStyle=run.highlight?'#101010':c.ink;
          ctx.fillText(run.s,left,baseline);
          left+=run.advance;
        }
      });
      ctx.restore();
    }};
  }
  function stack(ctx,c,parts,width,f,avatar) {
    const t=Library.presets[c.template];
    const blocks=[];
    const sans=c.font,serif=c.paragraph;
    const make=(v,size,family=sans,opts={},w=width)=>paragraph(ctx,c,v,w,{
      family,size:size*f,leading:family==='Spectral'?1.21:1.07,...opts
    });
    function append(b,gap=32) {
      if (b.h) blocks.push({...b,gap:blocks.length?gap*f:0});
    }
    for (const {kind,a,b} of parts) {
      switch (kind) {
        case 'heading': append(make(a,t.large||75,sans,{leading:1.03}));break;
        case 'intro': append(make(a,44,serif),24);break;
        case 'text': append(make(a,44,serif),40);break;
        case 'label': append(make(a,30,sans,{muted:true}));break;
        case 'question':
          append(make(a,53,sans,{bold:true}),52);
          append(make(b,42,serif),34);
          break;
        case 'quote': append(make(a,54,sans,{leading:1.15}));break;
        case 'link':
          append(make(a,42,serif,{italic:serif==='Spectral'}));
          append(make(b,44,sans,{bold:true}),54);
          break;
        case 'source':
          append(make(a,27,sans,{muted:!bleed(c)}),14);
          append(make(b,25,sans,{muted:!bleed(c)}),7);
          break;
        case 'fact':
        case 'columns': {
          const fact=kind==='fact',pad=fact?17*f:0;
          const gutter=Math.min(width*.12,20);
          const left=(width-gutter)*(fact?.37:.5),right=width-left-gutter;
          const l=make(a,fact?30:82,sans,{align:'left',muted:fact},left);
          const r=make(b,fact?30:82,sans,{align:'left',bold:fact},right);
          if (!l.h && !r.h) break;
          const h=Math.max(l.h,r.h)+pad*2;
          append({h,draw(x,y){
            if (fact) {
              ctx.save();
              ctx.fillStyle=c.ink;ctx.globalAlpha=.35;
              ctx.fillRect(x,y,width,1.5);
              ctx.fillRect(x,y+h-1.5,width,1.5);
              ctx.restore();
            }
            l.draw(x,y+pad);r.draw(x+left+gutter,y+pad);
          }},fact && blocks.at(-1)?.fact?0:20);
          blocks.at(-1).fact=fact;
          break;
        }
        case 'author': {
          const center=c.align==='center',d=avatar?.naturalWidth?Math.min(116*f,width*.36):0;
          const space=d?d+20*f:0;
          const w=width-(center?0:space);
          const name=make(a,31,sans,{bold:true},w);
          const job=make(b,28,sans,{muted:true},w);
          const lines=name.h+job.h+(name.h && job.h?8*f:0);
          const h=center?space+lines:Math.max(lines,d);
          append({h,draw(x,y) {
            const tx=x+(center||c.align==='right'?0:space);
            const ty=y+(center?space:(h-lines)/2);
            if (d) picture(ctx,{x:.5,y:.5,scale:1},avatar,box(x+(width-d)*alignOffset[c.align],center?y:y+(h-d)/2,d,d),true);
            name.draw(tx,ty);job.draw(tx,ty+name.h+8*f);
          }},52);
          break;
        }
      }
    }
    return {blocks,h:blocks.reduce((h,b)=>h+b.h+b.gap,0)};
  }

  function fit(ctx,c,parts,r,mode,avatar,splitHeight) {
    if (!parts.length || r.w<=0 || r.h<=0) return 1;
    let f=c.size/100;
    let result=stack(ctx,c,parts,r.w,f,avatar);
    if (result.h>r.h) {
      let low=0,high=f;
      for (let j=0;j<10;j++) {
        const mid=(low+high)/2;
        if (stack(ctx,c,parts,r.w,mid,avatar).h>r.h) high=mid;
        else low=mid;
      }
      f=low;
      result=stack(ctx,c,parts,r.w,f,avatar);
    }
    const offset=mode==='center'?.5:mode==='end'?1:0;
    let y=r.y+(r.h-result.h)*offset;
    result.blocks.forEach((b,i)=>{
      if (mode==='split' && i===result.blocks.length-1 && i) y=r.y+splitHeight-b.h;
      else y+=b.gap;
      b.draw(r.x,y);
      y+=b.h;
    });
    return f;
  }

  function symbol(ctx,x,y,w) {
    const r=w/4;
    ctx.beginPath();ctx.moveTo(x,y+r*.73);ctx.lineTo(x,y);ctx.lineTo(x+2*r,y);
    ctx.lineTo(x+2*r,y+r*.73);
    ctx.ellipse(x+3*r,y+r*.73,r,r*.73,0,Math.PI,2*Math.PI);
    ctx.stroke();
  }
  function decoration(ctx,c,i,total,z) {
    ctx.save();
    ctx.strokeStyle=ctx.fillStyle=c.ink;
    ctx.lineWidth=5;
    const {area,copy}=z;
    if (c.mark==='arch') {
      const h=Math.max(40,Math.min(290,copy.y-140,1300-copy.y-copy.h));
      ctx.beginPath();ctx.moveTo(100,100+h);ctx.lineTo(100,100);ctx.lineTo(980,100);ctx.lineTo(980,100+h);
      const bottom=c.number?1250:1340;
      ctx.moveTo(980,bottom-h);ctx.ellipse(540,bottom-h,440,h,0,0,Math.PI);
      ctx.stroke();
    }
    if (c.mark==='wide') {
      const roomAbove=copy.y-area.y, roomBelow=area.y+area.h-copy.y-copy.h;
      const sy=roomAbove>=roomBelow?Math.min(620,copy.y-190):Math.max(620,copy.y+copy.h+25);
      symbol(ctx,100,Math.max(area.y,Math.min(area.y+area.h-165,sy)),880);
    }
    if (c.mark==='base') symbol(ctx,100,area.y+area.h-161,880);
    const top=c.footer==='top';
    const y=top?100:1311;
    const folio=c.number?[i+1,total].map(n=>String(n).padStart(2,'0')).join(' / '):c.folio;
    if (c.footer!=='none' || c.number) {
      ctx.lineWidth=3.5;
      if (c.footer!=='none' && c.footer!=='topline') symbol(ctx,100,y,148);
      ctx.font='400 29px "'+c.font+'"';
      ctx.letterSpacing='-1px';ctx.textAlign='right';ctx.textBaseline='alphabetic';
      ctx.fillText(folio.replace(/\s+/g,' '),980,y+26,680);
    }
    ctx.restore();
  }
  function paint(ctx,c,index,total,photo,extra) {
    const z=zones(c,photo);
    const {area,copy,flow,media}=z;
    const rects=frames(c,media);
    if (photo && rects[0]) picture(ctx,c,photo,rects[0]);
    if (extra.secondary && rects[1]) picture(ctx,{x:.5,y:.5,scale:1},extra.secondary,rects[1]);
    if (bleed(c) && photo) {
      const fade=ctx.createLinearGradient(0,0,0,1440);
      const a=c.dim/100;
      for (const [pos,strength] of [[0,flow==='overlay'?.3:1],[.5,.4],[1,flow==='overlay'?1:.45]]) {
        fade.addColorStop(pos,'rgba(0,0,0,'+a*strength+')');
      }
      ctx.fillStyle=fade;ctx.fillRect(0,0,1080,1440);
    }
    decoration(ctx,c,index,total,z);
    let factor;
    if (['below','inset','corner'].includes(flow) && c.parts.some(p=>p.kind==='source' && (p.a || p.b))) {
      // Reserve a strip of the text budget directly above the image.
      const sources=c.parts.filter(p=>p.kind==='source');
      const body=c.parts.filter(p=>p.kind!=='source');
      const reserved=Math.min(copy.h*(body.length?.38:1),sources.length*86);
      const upper=fit(ctx,c,body,{...copy,h:copy.h-reserved},'start',extra.avatar);
      const lower=fit(ctx,c,sources,{...copy,y:media.y-reserved-20,h:reserved},'end',extra.avatar);
      factor=Math.min(upper,lower);
    } else if (flow==='catalog') {
      const cut=c.parts.findLastIndex(p=>p.kind==='fact')+1 || 1;
      const upper=fit(ctx,c,c.parts.slice(0,cut),{...copy,h:z.header},'start',extra.avatar);
      const lower=fit(ctx,c,c.parts.slice(cut),{...copy,y:media.y+media.h+20,h:copy.h-z.header},'start',extra.avatar);
      factor=Math.min(upper,lower);
    } else {
      const mode=['left','right'].includes(flow)?'center':flow==='overlay'?'end':flow;
      factor=fit(ctx,c,c.parts,copy,mode,extra.avatar,area.h);
    }
    return {factor,flow,rects};
  }
  function partPreview(canvas,part) {
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#f6f6f6';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/960,canvas.width/960);
    const card={template:'lead',paper:'#f6f6f6',size:120,font:'ONY One',paragraph:'Spectral',align:'left',ink:'#111111'};
    fit(ctx,card,[part],box(50,28,860,canvas.height*960/canvas.width-56),'center');
  }
  return {paint,zones,bleed,crop,partPreview};
})();
