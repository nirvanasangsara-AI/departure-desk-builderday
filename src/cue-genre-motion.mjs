const pi=Math.PI;
const random=i=>{const x=Math.sin(i*172.13+1.7)*16827.09;return x-Math.floor(x);};
const clip=x=>Math.max(0,Math.min(1,x));
const petals=Array.from({length:70},(_,i)=>({x:random(i*7),y:random(i*7+1),r:random(i*7+2),drift:random(i*7+3),turn:random(i*7+4),depth:random(i*7+5)}));
const hue=['#ffd6e4','#f5a6c8','#ffc3d9','#dc84aa','#ffe8ef'];
function romance(ctx,w,h,t,gust){
  for(const [i,p] of petals.entries()){
    const size=4+p.r*15, x=(p.x*w+Math.sin(t*.9+p.y*17)*(17+p.depth*32)+w*2+p.drift*t*25)%(w+55)-22;
    const y=(p.y*h+t*(25+p.r*49))%(h+48)-24;
    ctx.save();ctx.translate(x+gust*(170+p.x*w*.58),y-gust*(30+p.drift*170));
    ctx.rotate(p.turn*pi*2+t*(.51+p.drift)+gust*7);
    ctx.scale(.45+Math.abs(Math.sin(t*1.6+i))*.55,1);
    ctx.globalAlpha=(.22+p.depth*.62)*(1-gust*.88);
    if(p.depth>.91){ctx.shadowColor='#ffc8d4';ctx.shadowBlur=8+p.r*14;}
    ctx.fillStyle=hue[i%hue.length];
    ctx.beginPath();ctx.moveTo(0,size*.65);
    ctx.bezierCurveTo(-size*.8,-size*.17,-size*.47,-size*.83,-size*.11,-size*.6);
    ctx.lineTo(0,-size*.4);ctx.lineTo(size*.12,-size*.6);
    ctx.bezierCurveTo(size*.48,-size*.8,size*.8,-size*.13,0,size*.65);
    ctx.fill();ctx.restore();
  }
}
function horror(ctx,w,h,t,gust){
  const slit=w*(.77+Math.sin(t*.33)*.08);
  const fog=ctx.createLinearGradient(0,0,w,h);
  fog.addColorStop(0,'#07110c');fog.addColorStop(.58,'#182a2399');fog.addColorStop(1,'#07090c59');
  ctx.globalAlpha=(.25+.28*clip(t*1.1))*(1-gust);ctx.fillStyle=fog;ctx.fillRect(0,0,w,h);
  for(let i=0;i<9;i++){
    ctx.beginPath();ctx.moveTo((slit+gust*w)*(.78+i*.025),-16);
    ctx.lineTo((slit+gust*w)*(.79+i*.025),h+20);
    ctx.strokeStyle=i%3?'#9bd7af77':'#adf6c288';ctx.lineWidth=i%3?1:2;ctx.stroke();
  }
  for(let i=0;i<28;i++){
    const x=(random(i+7)*w+t*8)%(w+30), y=h*(.52+random(i+42)*.42);
    const r=36+random(i+82)*76, glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'#abcbb125');glow.addColorStop(1,'#abcbb100');
    ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  ctx.globalAlpha=1;
}
function thriller(ctx,w,h,t,gust){
  const radius=Math.min(w,h)*.27,cx=w*.8+gust*w*.48,cy=h*.44;
  ctx.save();ctx.translate(cx,cy);ctx.globalAlpha=(.7-gust*.6)*clip(t*2.2);
  for(let i=0;i<60;i++){
    ctx.rotate(pi/30);ctx.strokeStyle=i%5?'#eaae532f':'#ffcf73b9';ctx.lineWidth=i%5?1:2;
    ctx.beginPath();ctx.moveTo(radius*(i%5?.96:.88),0);ctx.lineTo(radius,0);ctx.stroke();
  }
  ctx.rotate((t*.92-2.2)%(pi*2));
  ctx.strokeStyle='#ffba49';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-radius*.13,0);ctx.lineTo(radius*.79,0);ctx.stroke();
  ctx.restore();
  ctx.strokeStyle='#ffbd562c';
  for(let i=0;i<8;i++){const y=((i*.143+t*.34)%1)*h;ctx.beginPath();ctx.moveTo(w*.34,y);ctx.lineTo(w,y);ctx.stroke();}
}
function comic(ctx,w,h,t,gust){
  const cx=w*.72,cy=h*.39;ctx.save();ctx.translate(cx+gust*w*.65,cy);ctx.rotate(gust*.7);
  const expand=clip(t*4), reach=Math.hypot(w,h);
  ctx.globalAlpha=(.12+.68*expand)*(1-gust*.86);
  for(let i=0;i<36;i++){
    const angle=i*pi/18,r=reach*(.17+random(i+27)*.19),inner=r*(1.22-expand*.34);
    ctx.fillStyle=i%3?'#181130':'#fff493';
    ctx.beginPath();ctx.moveTo(inner*Math.cos(angle),inner*Math.sin(angle));
    ctx.lineTo(reach*Math.cos(angle-.009),reach*Math.sin(angle-.009));
    ctx.lineTo(reach*Math.cos(angle+.013),reach*Math.sin(angle+.013));ctx.fill();
  }
  ctx.restore();
}
const drawFor={romance,horror,thriller,comic};
export function playGenre(canvas,theme){
  const draw=drawFor[theme],ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!draw||!ctx||reduced)return {stop:()=>{},sweep:()=>{}};
  let w=0,h=0,raf=0,stopped=false,shakeAt=null;
  const resize=()=>{
    ({width:w,height:h}=canvas.getBoundingClientRect());
    const dpr=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1900000/Math.max(1,w*h)));
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
  };
  resize();window.addEventListener('resize',resize);
  const start=performance.now();
  function frame(now){
    if(stopped)return;
    const t=(now-start)/1000, step=shakeAt===null?0:clip((now-shakeAt)/440),gust=step*step*(3-2*step);
    ctx.clearRect(0,0,w,h);draw(ctx,w,h,Math.min(t,12),gust);
    canvas.dataset.phase=shakeAt===null?theme:'sweep';
    if((shakeAt===null&&t<12)||(shakeAt!==null&&step<1))raf=requestAnimationFrame(frame);else raf=0;
  }
  raf=requestAnimationFrame(frame);
  return {
    sweep(){if(shakeAt!==null||stopped)return;shakeAt=performance.now();if(!raf)raf=requestAnimationFrame(frame);},
    stop(){stopped=true;cancelAnimationFrame(raf);window.removeEventListener('resize',resize);ctx.clearRect(0,0,w,h);delete canvas.dataset.phase;}
  };
}
