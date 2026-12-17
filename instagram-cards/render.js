// The same composition in design pixels is used for thumbnails, editing and export.
const Art = (() => {
  const width = 1080, height = 1440, margin = 100, gap = 20;
  const dx = (width - 2*margin + gap)/6, dy = (height - 2*margin + gap)/6;

  function box(col, row, cols, rows) {
    return { x: margin + col*dx, y: margin + row*dy, w: cols*dx - gap, h: rows*dy - gap };
  }
  const full = { x: 0, y: 0, w: width, h: height };
  const layouts = {
    cover: ['Обложка', full, box(0,1,6,5), 'end', 200],
    bottom: ['Текст внизу', full, box(0,1,6,5), 'end', 110],
    top: ['Текст вверху', full, box(0,1,6,5), 'start', 110],
    middle: ['Текст по центру', full, box(0,1,6,4), 'middle', 138],
    above: ['Фото сверху', box(0,1,6,3), box(0,4,6,2), 'end', 104],
    below: ['Фото снизу', box(0,3,6,3), box(0,1,6,2), 'start', 104],
    left: ['Фото слева', box(0,1,3,5), box(3,1,3,5), 'middle', 88],
    right: ['Фото справа', box(3,1,3,5), box(0,1,3,5), 'middle', 88],
    quote: ['Крупный текст', null, box(0,1,6,4), 'start', 128],
    text: ['Абзац', null, box(0,1,6,5), 'middle', 104],
    end: ['Текст у нижнего края', null, box(0,1,6,5), 'end', 152],
    poster: ['Фото без полей', full, box(0,1,6,5), 'end', 78]
  };
  const bleed = key => layouts[key][1] === full;

  function guides(ctx) {
    ctx.beginPath();
    for (let i=0; i<6; i++) {
      const col = box(i,0,1,6), row = box(0,i,6,1);
      ctx.rect(col.x,col.y,col.w,col.h);
      ctx.rect(row.x,row.y,row.w,row.h);
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0003';
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#fffd';
    ctx.stroke();
  }
  function crop(card, image) {
    const rect = {...layouts[card.layout][1]};
    if (!card.number && rect.y===margin+dy) {
      rect.y-=dy;
      rect.h+=dy;
    }
    const factor = Math.max(rect.w/image.width,rect.h/image.height)*card.scale;
    const w = image.width*factor, h = image.height*factor;
    const extraX = w-rect.w, extraY = h-rect.h;
    return { rect, w, h, extraX, extraY, x:rect.x - extraX*card.x, y:rect.y - extraY*card.y };
  }
  function picture(ctx,card,image) {
    const {rect,w,h,x,y} = crop(card,image);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x,rect.y,rect.w,rect.h);
    ctx.clip();
    ctx.drawImage(image,x,y,w,h);
    if (bleed(card.layout)) {
      const dark = ctx.createLinearGradient(0,0,0,height);
      const alpha = card.dim/100;
      dark.addColorStop(0, 'rgba(0,0,0,'+alpha*.78+')');
      if (card.layout === 'top') {
        dark.addColorStop(.38, 'rgba(0,0,0,'+alpha*.89+')');
        dark.addColorStop(.68, 'rgba(0,0,0,0)');
      } else {
        dark.addColorStop(.38, 'rgba(0,0,0,'+alpha*.15+')');
      }
      dark.addColorStop(1, 'rgba(0,0,0,'+alpha+')');
      ctx.fillStyle = dark;
      ctx.fillRect(0,0,width,height);
    }
    ctx.restore();
  }

  // Closed contour lines, staggered as they climb towards the ridge.
  function relief(ctx, card, textTop, textBottom) {
    ctx.save();
    ctx.strokeStyle = card.ink;
    ctx.lineWidth = 3;
    ctx.globalAlpha = .76;
    // Keep an open band between the folio and a bottom-aligned headline.
    if (textTop > height-textBottom) {
      const first = card.number ? 250 : 0;
      const available = textTop-first-55;
      const count = Math.floor(available / 21);
      for (let j=0; j<count; j++) {
        const t = j/count;
        ctx.beginPath();
        for (let x=0; x<=width; x+=4) {
          const ridge = .5 + .21*Math.sin(x/210 + t*2.7) + .065*Math.sin(x/110 - t*1.6);
          ctx.lineTo(x,first+available*(ridge + (t-.5)*.49));
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.translate(0,Math.max(0,textBottom-675));
    for (let j=0; j<38; j++) {
      const r = 65+j*24;
      ctx.beginPath();
      for (let i=0; i<=320; i++) {
        const a = i*Math.PI/160;
        const radius = r*(1+.11*Math.cos(3*a+j*.043)+.07*Math.sin(5*a)+.042*Math.cos(8*a-j*.061)+.022*Math.sin(12*a+j*.09));
        const x = 756 - j*6 + radius*Math.cos(a);
        const y = 1315 + radius*Math.sin(a)*.59 - .23*(x-720) + 56*Math.sin(x/182+j*.028);
        ctx.lineTo(x,y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function folio(ctx, index, total) {
    ctx.save();
    ctx.translate(151,151);
    for (let i=0; i<12; i++) {
      ctx.fillRect(-6,-51,12,52);
      ctx.rotate(Math.PI/6);
    }
    ctx.restore();
    ctx.font = '480 50px "Source Sans 3", sans-serif';
    ctx.letterSpacing = '-1px';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText([index+1,total].map(n=>String(n).padStart(2,'0')).join(' / '),980,150);
  }
  function setFont(ctx, size, heading) {
    ctx.font = (heading ? '510 ' : '420 ')+size+'px "Source Sans 3", sans-serif';
    ctx.letterSpacing = (-size*(heading ? .043 : .023))+'px';
  }
  function lines(ctx, value, maxWidth) {
    if (!value.trim()) return [];
    const result = [];
    for (const paragraph of value.trim().split('\n')) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/)) {
        const candidate = line ? line+' '+word : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line) result.push(line);
        line = word;
        if (ctx.measureText(word).width > maxWidth) {
          line = '';
          for (const char of word) {
            if (ctx.measureText(line+char).width > maxWidth) {
              result.push(line);
              line = '';
            }
            line += char;
          }
        }
      }
      result.push(line);
    }
    return result;
  }

  function typeset(ctx,card) {
    const [, ,area,placement,baseSize] = layouts[card.layout];
    const rect = {...area};
    if (!card.number && card.layout!=='above') {
      rect.y -= dy;
      rect.h += dy;
      if (placement === 'middle' && rect.w === 880) rect.h = 1240;
    }
    let factor = card.size/100;
    const title = card.title, body = card.body;
    let blocks, height, spacing;
    do {
      spacing = 42*factor;
      blocks = [title,body].map((value,i)=>{
        const size = (i ? (card.layout === 'cover' ? 66 : 59) : baseSize)*factor;
        setFont(ctx,size,!i);
        const rows = lines(ctx,value,rect.w);
        const leading = size*(i ? 1.09 : .98);
        return {size,rows,leading,h:rows.length*leading,heading:!i};
      }).filter(block=>block.rows.length);
      height = blocks.reduce((sum,b)=>sum+b.h,0)+(blocks.length===2 ? spacing : 0);
      if (height <= rect.h) break;
      factor *= .94;
    } while (factor>.01);
    const y = rect.y + (rect.h-height)*({start:0,middle:.5,end:1})[placement];
    return {blocks,rect,y,height,spacing};
  }

  function paint(canvas,card,index,total,image,grid=false,extra={}) {
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(canvas.width/width, canvas.height/height);
    ctx.fillStyle = card.paper;
    ctx.fillRect(0,0,width,height);
    if (card.template) {
      const result=Editorial.paint(ctx,card,index,total,image,extra);
      if (grid) guides(ctx);
      ctx.restore();
      return result;
    }
    if (image && layouts[card.layout][1]) picture(ctx,card,image);
    ctx.fillStyle = card.ink;
    const {blocks,rect,y,height:textHeight,spacing} = typeset(ctx,card);
    if (card.pattern) {
      relief(ctx,card,y,y+textHeight);
    }
    if (card.number) folio(ctx,index,total);
    ctx.textAlign = card.align;
    ctx.textBaseline = 'middle';
    const x = rect.x + rect.w*({left:0,center:.5,right:1})[card.align];
    let cursor = y;
    for (const b of blocks) {
      setFont(ctx,b.size,b.heading);
      for (const line of b.rows) {
        ctx.fillText(line,x,cursor + b.leading*.43);
        cursor += b.leading;
      }
      cursor += spacing;
    }
    if (grid) guides(ctx);
    ctx.restore();
  }
  return {paint,layouts,crop,bleed};
})();
