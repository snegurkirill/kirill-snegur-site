import {draw} from './geometry.js';

export const ratios = {'1:1':1,'3:4':3/4,'4:5':.8,'9:16':9/16,'4:3':4/3,'16:9':16/9};

export function dimensions(format, size) {
  const ratio=ratios[format];
  return [Math.round(size*Math.min(1,ratio)), Math.round(size/Math.max(1,ratio))];
}

export function paint(canvas, state, transparent=false) {
  const ctx=canvas.getContext('2d');
  const {width:w, height:h}=canvas;
  ctx.clearRect(0,0,w,h);
  if (!transparent) {
    ctx.fillStyle=state.paper;
    ctx.fillRect(0,0,w,h);
  }
  ctx.save();
  ctx.translate(w/2,h/2);
  const k=Math.min(w,h)*state.scale/100000;
  ctx.scale(k,k);
  ctx.rotate(state.angle*Math.PI/180);
  ctx.strokeStyle=state.ink;
  function stroke(width) {
    ctx.lineWidth=width;
    ctx.stroke();
  }
  draw(state,{
    ratio:ratios[state.format],
    line(x,y,x2,y2,width) {
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x2,y2);
      stroke(width);
    },
    ellipse(x,y,rx,ry,angle,width) {
      ctx.beginPath();
      ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
      stroke(width);
    },
    path(points,width) {
      ctx.beginPath();
      ctx.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
      stroke(width);
    }
  });
  ctx.restore();
}

const num = n=>Math.round(n*100)/100;

export function vector(state, transparent=false) {
  const [w,h]=dimensions(state.format,2160);
  const k=Math.min(w,h)*state.scale/100000;
  const shapes=[];
  draw(state,{
    ratio:ratios[state.format],
    line(x,y,x2,y2,width) {
      shapes.push(`<path d="M${num(x)} ${num(y)}L${num(x2)} ${num(y2)}" stroke-width="${num(width)}"/>`);
    },
    ellipse(x,y,rx,ry,angle,width) {
      shapes.push(`<ellipse transform="translate(${num(x)} ${num(y)}) rotate(${num(angle*180/Math.PI)})" rx="${num(rx)}" ry="${num(ry)}" stroke-width="${num(width)}"/>`);
    },
    path(points,width) {
      shapes.push(`<path d="M${points.map(num).join(' ')}" stroke-width="${num(width)}"/>`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
${transparent ? '' : '<rect width="100%" height="100%" fill="'+state.paper+'"/>'}
<g transform="translate(${w/2} ${h/2}) scale(${k}) rotate(${state.angle})" stroke="${state.ink}" fill="none">
${shapes.join('\n')}
</g></svg>`;
}
