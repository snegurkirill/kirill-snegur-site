// All motifs share the same 1000-unit square and emit polylines, ellipses
// or individual strokes. Only the output device knows about pixels.
const tau = Math.PI * 2;
const {sin, cos, PI, round} = Math;

export const motifs = [
  {name:'Лента',     parameter:'Модули', min:2, max:8, value:5, draw:ribbon},
  {name:'Орбита',    parameter:'Витки',  min:1, max:8, value:3, draw:orbit},
  {name:'Рельеф',    parameter:'Волны',  min:1, max:6, value:2, draw:terrain},
  {name:'Симметрия', parameter:'Ряды',   min:2, max:10,value:6, draw:mirror},
  {name:'Розетка',   parameter:'Лучи',   min:3, max:12,value:5, draw:rosette},
  {name:'Сигнал',    parameter:'Полосы', min:2, max:14,value:8, draw:signal}
];

function randomSequence(seed) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

// A serpentine path visits every cell once. Join an end to a neighbour
// and reverse the enclosed section to change the route without crossings.
function route(cols, rows, seed) {
  const rand = randomSequence(seed || 5);
  const path = Array.from({length:cols*rows}, (_,i) =>
    Math.floor(i/cols)%2 ? i+cols-1-2*(i%cols) : i);
  for (let k=0; k<path.length*2; k++) {
    if (rand()<0.5) path.reverse();
    const start = path[0];
    const choices = path.map((p,j) => j>1 &&
      Math.abs(p%cols-start%cols) + Math.abs(Math.floor(p/cols)-Math.floor(start/cols)) === 1 ? j : 0).filter(Boolean);
    const i=choices[Math.floor(rand()*choices.length)];
    if (i>1) path.unshift(...path.splice(0,i).reverse());
  }
  return path;
}

// Each bend is a fan of normals along a quarter circle. The phase travels
// along the centreline, keeping spacing and weight continuous at joins.
function trace(g, path, cols, cell, offsetX, offsetY, reflect=1) {
  const {density, weight, phase, amplitude, line} = g;
  const half = cell * .46;
  const step = cell / (density * .38);
  let length = 0, pos = step/2;
  for (let i=0; i<path.length; i++) {
    const p = path[i];
    const x = offsetX + (p%cols+.5)*cell;
    const y = offsetY + (Math.floor(p/cols)+.5)*cell;
    const a = i ? p-path[i-1] : path[1]-p;
    const b = i<path.length-1 ? path[i+1]-p : a;
    const u = a%cols, v = Math.trunc(a/cols);
    const s = b%cols, t = Math.trunc(b/cols);
    const turn = u*t-v*s;
    const arc = turn ? PI/4 : 1;
    const end = length + cell*arc;
    while (pos < end) {
      const f = (pos-length)/(cell*arc);
      let cx=x+cell*u*(f-.5), cy=y+cell*v*(f-.5);
      let nx=-v, ny=u;
      if (turn) {
        const angle = f*PI/2;
        nx = -turn*(s*cos(angle)-u*sin(angle));
        ny = -turn*(t*cos(angle)-v*sin(angle));
        cx = x+cell/2*(s-u+turn*nx);
        cy = y+cell/2*(t-v+turn*ny);
      }
      const theta = pos/cell*3.4-phase;
      const w = step*.43*weight*(1+amplitude*.65*sin(theta+1));
      line(reflect*(cx-nx*half),cy-ny*half,reflect*(cx+nx*half),cy+ny*half,w);
      pos += step*(1-amplitude*.56*sin(theta));
    }
    length = end;
  }
}

function ribbon(g) {
  const {n,seed,ratio} = g;
  const cols = round(n*Math.max(1,ratio)), rows = round(n*Math.max(1,1/ratio));
  const cell = 840/n;
  const path = route(cols,rows,seed);
  trace(g,path,cols,cell,-cols*cell/2,-rows*cell/2);
}

function mirror(g) {
  const {n,seed,ratio} = g;
  const cols = Math.max(2,round(n*ratio/2));
  const cell = 840*Math.max(1,ratio)/Math.max(cols*2,n*ratio);
  const path = [];
  const rand = randomSequence(seed);
  // Odd rows turn into the next row at a shared outer edge.
  let inset = cols>2 ? 1 : 0;
  for (let row=0; row<n; row++) {
    if (row%2) inset = cols>2 && (seed ? rand()<.45 : row===n-1) ? 1 : 0;
    const indices = Array.from({length:cols-inset}, (_,i) => row*cols+i);
    path.push(...(row%2 ? indices : indices.reverse()));
  }
  for (const sign of [-1,1]) trace(g,path,cols,cell,0,-n*cell/2,sign);
}

function orbit(g) {
  const {n,seed,density,phase,amplitude,weight,ellipse} = g;
  const r = randomSequence(seed);
  const radius = 240+r()*60, minor=55+r()*60;
  const count = round(density*1.6);
  for (let i=0;i<count;i++) {
    const a = tau*i/count;
    const b = n*a+phase;
    const twist = amplitude*.82*sin(b);
    ellipse(radius*cos(a),radius*sin(a),173,minor+24*cos(b)*amplitude,
      a+twist,weight*2.7*(1+.4*amplitude*sin(2*b)));
  }
}

function terrain(g) {
  const {n,seed,density,phase,amplitude,weight,path,ratio} = g;
  const r = randomSequence(seed);
  const skew = r()-.5, delta=r()*tau;
  const count = round(density*.95);
  for (let i=0;i<count;i++) {
    const v=i/count, points=[];
    for (let j=0;j<=180;j++) {
      const u=j/180;
      const wave=sin(n*PI*u+v*4.5+phase+delta)*cos(v*3+skew*u*5)
        + .42*cos(u*PI*3-v*5+phase);
      const x = (u-.5)*760+(v-.5)*108;
      const y = (v-.5)*595+wave*(55+75*amplitude);
      points.push(x*Math.max(1,ratio),y*Math.max(1,1/ratio));
    }
    path(points,weight*(2.3+amplitude*sin(v*13-phase)));
  }
}

function rosette(g) {
  const {n,seed,density,phase,amplitude,weight,path} = g;
  const r=randomSequence(seed);
  const twist=1+r()*2, shift=r()*tau;
  const count=round(density*.76);
  for (let i=0;i<count;i++) {
    const v=i/count, points=[];
    for (let j=0;j<=360;j++) {
      const a=j/360*tau;
      const radius=90+v*270+(45+amplitude*48)*sin(a*n+shift+twist*v+phase);
      points.push(radius*cos(a),radius*sin(a));
    }
    path(points,weight*(2.6+amplitude*sin(v*6+phase)));
  }
}

function signal(g) {
  const {n,seed,density,phase,amplitude,weight,line,ratio} = g;
  const rand=randomSequence(seed);
  const width=825*Math.max(1,ratio);
  const h=816*Math.max(1,1/ratio)/n;
  const count=round(density*1.8);
  for (let i=0;i<n;i++) {
    const y=(i-(n-1)/2)*h, shift=rand()*tau;
    for (let j=0;j<count;j++) {
      const a=j/count*tau;
      const u=a*1.8+shift+phase;
      const x=(j/(count-1)-.5)*width;
      const len=h*(.29+amplitude*.19*sin(u)*cos(a+i));
      const tilt=len*.5*amplitude*sin(u+a)*cos(u*2);
      line(x-tilt,y-len,x+tilt,y+len,weight*2.9*(1+amplitude*.6*sin(u*2)));
    }
  }
}

export function draw(state, surface) {
  motifs[state.motif].draw({
    ...surface, ...state, weight:state.thickness/2,
    amplitude:state.variation/100, phase:state.time*tau
  });
}
