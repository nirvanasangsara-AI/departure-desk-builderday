const media=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function randomFrom(seed){
  let n=seed|0;
  return ()=>{ n=(Math.imul(n,1664525)+1013904223)|0; return (n>>>0)/4294967296; };
}
const pick=(r,min,max)=>min+(max-min)*r();
function shape(ctx,pts){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
function frost(ctx,w,h,amount){
  const grad=ctx.createRadialGradient(w*.51,h*.48,Math.min(w,h)*.07,w*.5,h*.5,Math.hypot(w,h)*.56);
  grad.addColorStop(0,'rgba(26,69,84,0)');
  grad.addColorStop(.61,`rgba(109,198,223,${.11*amount})`);
  grad.addColorStop(1,`rgba(192,235,245,${.56*amount})`);
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
}
export function playCue(canvas,scene){
  const c=canvas.getContext('2d'); if(!c)return ()=>{};
  const b=canvas.getBoundingClientRect(), w=b.width, h=b.height;
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.max(1,Math.round(w*dpr)); canvas.height=Math.max(1,Math.round(h*dpr));
  c.scale(dpr,dpr);
  if(media())return ()=>{};
  const rng=randomFrom(scene==='ice'?919:scene==='cut'?888:733);
  const sx=w*.5,sy=h*.45, radial=Math.hypot(w,h)*.72;
  const rays=Array.from({length:15},(_,i)=>{
    const a=(i+pick(rng,-.23,.23))/15*Math.PI*2;
    return [0,.29,.58,1].map((m,j)=>[sx+Math.cos(a)*m*radial+(!j?0:pick(rng,-15,15)),sy+Math.sin(a)*m*radial+(!j?0:pick(rng,-15,15))]);
  });
  const shards=[];
  rays.forEach((pts,i)=>{
    const np=rays[(i+1)%rays.length];
    for(let n=1;n<pts.length;n++){
      const poly=n===1?[pts[0],pts[1],np[1]]:[pts[n-1],pts[n],np[n],np[n-1]];
      const x=poly.reduce((a,v)=>a+v[0],0)/poly.length,y=poly.reduce((a,v)=>a+v[1],0)/poly.length;
      shards.push({x,y,points:poly.map(([X,Y])=>[X-x,Y-y]),vx:(x-sx)*.52+pick(rng,-85,85),vy:pick(rng,-180,-60)+(y-sy)*.13,spin:pick(rng,-3.4,3.4),phase:pick(rng,0,6.28),z:pick(rng,.65,1.4),glow:pick(rng,.4,.92)});
    }
  });
  const flecks=Array.from({length:45},()=>({x:pick(rng,0,w),y:pick(rng,0,h),v:pick(rng,18,90),z:pick(rng,.6,3),p:pick(rng,0,6.28)}));
  const start=performance.now();let frame=0;
  function draw(at){
    const t=(at-start)/1000;c.clearRect(0,0,w,h);
    if(scene==='ice'){
      if(t<.55){
        const amt=Math.min(1,t/.32);frost(c,w,h,amt);
        c.strokeStyle=`rgba(211,245,255,${amt*.68})`;c.lineWidth=.9;c.shadowBlur=8;c.shadowColor='#a3dafc';
        rays.forEach(pts=>{c.beginPath();pts.slice(0,t<.29?2:t<.4?3:4).forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}); c.shadowBlur=0;
      }else{
        const s=t-.55, fade=Math.max(0,1-s/1.53);frost(c,w,h,fade*.65);
        shards.forEach(q=>{
          const a=q.spin*s,z=.82+q.z*s;
          c.save();c.translate(q.x+q.vx*s,q.y+q.vy*s+390*s*s);c.rotate(a*.52);c.scale(z*Math.max(.16,Math.abs(Math.cos(a+q.phase*.14))),z);
          shape(c,q.points);const g=c.createLinearGradient(-60,-50,100,120);
          g.addColorStop(0,`rgba(220,249,255,${fade*q.glow*.58})`);g.addColorStop(.43,`rgba(76,157,203,${fade*.11})`);g.addColorStop(1,`rgba(186,224,254,${fade*.38})`);
          c.fillStyle=g;c.fill();c.lineWidth=1.12;c.strokeStyle=`rgba(192,234,255,${fade*q.glow*.8})`;c.stroke();c.restore();
        });
      }
    }
    if(scene==='cut' && t<1.35){
      const p=Math.min(1,t/.42),x0=-w*.09,x1=w*1.1,y0=h*.72,y1=h*.28;
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x0+(x1-x0)*p,y0+(y1-y0)*p);
      c.strokeStyle=`rgba(255,222,146,${Math.max(0,1-(t-.27)*.95)})`;c.shadowColor='#f9be5d';c.shadowBlur=20;c.lineWidth=2.7;c.stroke();c.shadowBlur=0;
    }
    const cool=scene!=='cut';
    flecks.forEach(f=>{
      const alpha=Math.max(0,1-t/2.5)*(.22+Math.sin(t*5+f.p)*.16);
      c.fillStyle=cool?`rgba(221,252,247,${alpha})`:`rgba(250,196,99,${alpha})`;
      c.beginPath();c.arc(f.x+Math.sin(t*1.5+f.p)*13,f.y+(scene==='ice'?t*t*f.v*.75:-t*f.v),f.z,0,Math.PI*2);c.fill();
    });
    if(t<2.55)frame=requestAnimationFrame(draw);else c.clearRect(0,0,w,h);
  }
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);c.clearRect(0,0,w,h);};
}
