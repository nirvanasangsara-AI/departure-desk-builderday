export const ICE={freeze:.82,firstSnap:.62,secondSnap:.94,split:1.37,finish:2.62};
const TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=(t)=>{t=clamp(t);return t*t*(3-2*t);};
function rng(seed){let v=seed|0;return ()=>{v=(Math.imul(v,1664525)+1013904223)|0;return (v>>>0)/4294967296;};}
const range=(r,a,b)=>a+(b-a)*r();
const mix=(a,b,t)=>a+(b-a)*t;
function poly(c,pt){c.beginPath();pt.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();}
function line(c,pt,p){
  if(p<=0)return;
  c.beginPath();c.moveTo(...pt[0]);
  const seg=clamp(p)*(pt.length-1);
  for(let i=1;i<pt.length&&i-1<seg;i++){
    const k=clamp(seg-i+1);
    c.lineTo(mix(pt[i-1][0],pt[i][0],k),mix(pt[i-1][1],pt[i][1],k));
  }
  c.stroke();
}
function crystals(w,h,origin){
  const s=Math.min(1,820/Math.max(w,h));
  const layer=document.createElement('canvas');layer.width=Math.round(w*s);layer.height=Math.round(h*s);
  const c=layer.getContext('2d'); if(!c)return layer;
  c.scale(s,s);
  const [x0,y0]=origin,r=rng(45219);
  const cover=c.createLinearGradient(x0,y0,w,h);
  cover.addColorStop(0,'rgba(145,207,229,.69)');cover.addColorStop(.31,'rgba(55,116,152,.54)');cover.addColorStop(.78,'rgba(39,83,121,.60)');cover.addColorStop(1,'rgba(100,156,192,.66)');
  c.fillStyle=cover;c.fillRect(0,0,w,h);
  for(let i=0;i<2150;i++){
    const x=r()*w,y=r()*h,d=Math.hypot((x-x0)/w,(y-y0)/h);
    const a=range(r,.04,.26)*(1-clamp(d*.69));
    c.fillStyle=i%4===0?`rgba(1,35,65,${a})`:`rgba(221,248,255,${a})`;
    const z=range(r,.7,3.8);c.fillRect(x,y,z,z*range(r,.18,1));
  }
  c.lineCap='round';
  for(let i=0;i<153;i++){
    const ox=i<51?range(r,0,w*.48):r()*w,oy=i<51?range(r,0,h*.47):r()*h;
    const length=range(r,7,43)*(i<12?1.8:1)*Math.min(1.75,w/480+.58);
    const a0=r()*TAU;
    c.strokeStyle=`rgba(220,246,255,${range(r,.14,.45)})`;c.lineWidth=range(r,.35,1.18);
    c.beginPath();
    for(let j=0;j<6;j++){
      const a=a0+j*TAU/6,dx=Math.cos(a),dy=Math.sin(a);
      c.moveTo(ox,oy);c.lineTo(ox+dx*length,oy+dy*length);
      for(const u of [.37,.62,.78]){
        const x=ox+dx*length*u,y=oy+dy*length*u,b=length*(1-u)*.51;
        for(const d of [-1,1]){
          const phi=a+d*.89;const ex=x+Math.cos(phi)*b,ey=y+Math.sin(phi)*b;
          c.moveTo(x,y);c.lineTo(ex,ey);
          if(u<.66){c.moveTo(mix(x,ex,.64),mix(y,ey,.64));c.lineTo(ex+dx*b*.21,ey+dy*b*.21);}
        }
      }
    }
    c.stroke();
  }
  return layer;
}
export function makeIce(w,h){
  const r=rng(66128), origin=[w*.075,h*.24], [x0,y0]=origin, radius=Math.hypot(w,h)*1.21;
  const coat=crystals(w,h,origin);
  const rays=[];
  const count=16;
  for(let i=0;i<count;i++){
    const a=(i+range(r,-.26,.26))/count*TAU;
    const len=radius*range(r,.79,1.1);
    const pts=[[x0,y0]];
    for(let j=1;j<=9;j++){
      const u=j/9, bend=Math.sin(j*1.89+i*1.43)*Math.min(w,h)*(.011+.032*u)+range(r,-.02,.02)*Math.min(w,h);
      pts.push([x0+Math.cos(a)*u*len-Math.sin(a)*bend,y0+Math.sin(a)*u*len+Math.cos(a)*bend]);
    }
    const to=[pts[3],pts[6],pts[9]];
    const branch=pts.slice(2,8).flatMap((base,j)=>{
      if((i+j)%3===0)return [];
      const arm=range(r,.034,.13)*radius, phi=a+((i+j)%2?1:-1)*range(r,.47,1.23);
      return [{start:.32+j*.094,points:[base,[base[0]+Math.cos(phi)*arm*.48,base[1]+Math.sin(phi)*arm*.48],[base[0]+Math.cos(phi+.18)*arm,base[1]+Math.sin(phi+.18)*arm]]}];
    });
    rays.push({pts,to,branch,angle:a,delay:range(r,0,.14)});
  }
  const shards=[];
  rays.forEach((a,i)=>{
    const b=rays[(i+1)%rays.length];
    for(let k=0;k<3;k++){
      const points=k===0?[origin,a.to[0],b.to[0]]:[a.to[k-1],a.to[k],b.to[k],b.to[k-1]];
      const x=points.reduce((v,p)=>v+p[0],0)/points.length, y=points.reduce((v,p)=>v+p[1],0)/points.length;
      shards.push({x,y,p:points.map(([a,b])=>[a-x,b-y]),spin:range(r,-2.5,2.5),rx:range(r,.85,2.7),vx:range(r,-.11,.11)*w+(x-x0)*.13,vy:range(r,-.27,-.06)*h,z:range(r,-.16,.46),delay:range(r,0,.18)+(k*.014),glow:range(r,.33,.78)});
    }
  });
  const dust=Array.from({length:88},()=>({x:range(r,0,w),y:range(r,0,h),vx:range(r,-.22,.24)*w,vy:range(r,-.48,-.05)*h,z:range(r,.45,3.3),life:range(r,.32,1.13),wait:range(r,.0,.22)}));
  return (c,t)=>{
    c.save();
    if(t<ICE.split){
      const reach=smooth(t/ICE.freeze)*radius;
      const bg=c.createRadialGradient(x0,y0,2,x0,y0,Math.max(3,reach));
      bg.addColorStop(0,'rgba(145,214,244,.27)');bg.addColorStop(.68,'rgba(91,169,213,.19)');bg.addColorStop(1,'rgba(42,99,158,0)');
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      if(reach>6){
        const front=[];
        for(let j=0;j<88;j++){
          const a=j/88*TAU;
          const f=1+Math.sin(a*7+.3)*.095+Math.sin(a*15+1.8)*.038+Math.sin(a*29)*.014;
          front.push([x0+Math.cos(a)*reach*f,y0+Math.sin(a)*reach*f]);
        }
        c.save();poly(c,front);c.clip();
        c.globalAlpha=clamp(.38+t*.9);c.drawImage(coat,0,0,w,h);c.restore();
        if(t<.99){c.save();poly(c,front);c.strokeStyle=`rgba(179,228,255,${.47*(1-smooth((t-.55)/.45))})`;c.shadowColor='#b3f1ff';c.shadowBlur=10;c.lineWidth=1.3;c.stroke();c.restore();}
      }
      c.lineJoin='miter';c.lineCap='round';
      rays.forEach((a,i)=>{
        const main=i===0||i===2||i===4?ICE.firstSnap:i%3===0?ICE.secondSnap:1.07;
        const p=clamp((t-main-a.delay)/.25);
        if(!p)return;
        c.lineWidth=i%4===0?1.65:.7;c.strokeStyle=i%4===0?'rgba(210,246,255,.86)':'rgba(181,218,242,.51)';
        c.shadowColor='#b3dcf8';c.shadowBlur=4;line(c,a.pts,p);
        c.strokeStyle='rgba(192,231,250,.43)';c.shadowBlur=0;c.lineWidth=.68;
        a.branch.forEach(b=>line(c,b.points,(p-b.start)*2.9));
      });
    } else {
      const q=t-ICE.split;
      shards.forEach(f=>{
        const s=Math.max(0,q-f.delay);
        const alpha=1-smooth((s-.26)/.85);
        if(alpha<=0)return;
        c.save();c.translate(f.x+f.vx*s,f.y+f.vy*s+h*1.16*s*s);
        c.rotate(f.spin*s*.42);
        c.scale(Math.max(.12,Math.abs(Math.cos(s*f.rx)))*(1+s*f.z),1+s*f.z);
        poly(c,f.p);c.clip();c.globalAlpha=alpha*.87;c.drawImage(coat,-f.x,-f.y,w,h);
        poly(c,f.p);c.globalAlpha=alpha;c.strokeStyle=`rgba(211,245,255,${f.glow})`;c.lineWidth=1.1;c.stroke();c.restore();
      });
      dust.forEach(f=>{
        const x=q-f.wait;
        if(x<0||x>=f.life)return;
        c.globalAlpha=Math.pow(1-x/f.life,1.6)*.7;c.fillStyle='#d1f3ff';
        c.save();c.translate(f.x+f.vx*x,f.y+f.vy*x+h*.68*x*x);c.rotate(x*3);
        c.fillRect(0,0,f.z,f.z*1.55);c.restore();
      });
    }
    c.restore();
  };
}
