const unit = p => Math.max(0, Math.min(1, p));
const smooth = p => {const v = unit(p);return v*v*(3-2*v);};
const easeOut = p => 1-(1-unit(p))**3;
const move = (a,b,p) => a+(b-a)*p;

function seeded(){
  let state=2966418053;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function path(c,points){
  c.beginPath();
  for(let i=0;i<points.length;i++) i?c.lineTo(...points[i]):c.moveTo(...points[i]);
  c.closePath();
}

/** Full-frame diagonal delay alert. The overlay owns no DOM and does not clear the canvas. */
export function makeSlash(w,h){
  const rand=seeded(), scale=Math.max(0.72,Math.min(1.42,Math.sqrt(w*h/430000)));
  const x0=-w*.12,x1=w*1.13,y0=h*.80,y1=h*.20,dx=x1-x0,dy=y1-y0;
  const length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length;
  const furthest=Math.max(...[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>Math.abs((x-x0)*nx+(y-y0)*ny)))+20;
  const bleedingEdge=Array.from({length:15},()=>rand()*.22+.83);
  const grain=Array.from({length:180},()=>[rand()*w,rand()*h,.2+rand()*1.9,rand()*.15]);
  const sparks=Array.from({length:44},()=>{
    const p=rand(), side=rand()<.5?-1:1;
    return {p,side,speed:(40+rand()*550)*scale,travel:(rand()-.62)*160*scale,
      size:(.55+rand()*2.1)*scale,lifetime:.24+rand()*.53,hot:.35+rand()*.65};
  });
  return (c,t)=>{
    if(t<0||t>=1.32||w<=0||h<=0)return;
    const press=smooth(t/.12), exit=1-smooth((t-1.02)/.30);
    const split=easeOut((t-.34)/.28), curl=smooth((t-.36)/.32), gap=Math.min(w,h)*.11*split;
    const flood=easeOut((t-.375)/.305);
    const attack=easeOut((t-.205)/.19);
    c.save();c.globalAlpha*=press*exit;
    const blackout=c.createRadialGradient(.53*w,.50*h,0,.51*w,.51*h,.74*Math.hypot(w,h));
    blackout.addColorStop(0,'#1b1721');blackout.addColorStop(.55,'#14101a');blackout.addColorStop(1,'#0e0a12');
    c.fillStyle=blackout;c.fillRect(0,0,w,h);
    for(const side of [-1,1]){
      const paint = side===-1?'#35232c':'#2b1d26';
      c.save();
      c.translate(side*(nx*gap+split*w*.07),side*(ny*gap+split*h*.014));
      c.translate(w*.52,h*.51);c.rotate(side*curl*.032);c.scale(1-curl*.036,1-curl*.026);c.translate(-w*.52,-h*.51);
      const pad=Math.max(w,h)*.33;
      path(c,side===-1?[[x0,y0],[x1,y1],[x1+pad,-pad],[x0-pad,-pad]]:[[x0,y0],[x1,y1],[x1+pad,h+pad],[x0-pad,h+pad]]);
      c.clip();
      const red=c.createRadialGradient(w*(side===-1?.31:.68),h*(side===-1?.22:.68),0,w*.49,h*.47,.72*Math.hypot(w,h));
      red.addColorStop(0,side===-1?'#423340':'#332634');red.addColorStop(.42,paint);red.addColorStop(1,'#160e19');
      c.fillStyle=red;c.fillRect(-pad,-pad,w+2*pad,h+2*pad);
      c.fillStyle='rgba(22,3,10,.10)';
      for(let y=-pad;y<h+pad;y+=5*scale)c.fillRect(-pad,y,w+2*pad,scale*.5);
      for(const [x,y,size,a] of grain){c.fillStyle=`rgba(255,145,129,${a})`;c.fillRect(x,y,size*scale,size*.7*scale);}
      if(split>.001){
        const rim=c.createLinearGradient(w*.5,h*.5-nx*12,w*.5+ny*72,h*.5+nx*72);
        rim.addColorStop(0,'rgba(255,143,130,.24)');rim.addColorStop(1,'rgba(227,43,72,0)');
        c.shadowColor='#fe3b4e';c.shadowBlur=12*scale;c.strokeStyle='rgba(255,124,116,.56)';c.lineWidth=2*scale;
        c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.shadowBlur=0;
        c.fillStyle=rim;
        path(c,[[x0,y0],[x1,y1],[x1+nx*24*side,y1+ny*24*side],[x0+nx*24*side,y0+ny*24*side]]);c.fill();
      }
      c.restore();
    }
    // Red advances along the normal of the cut, not as a fade or a screen-wide flash.
    if(flood>0){
      c.save();
      if(flood<1){
        const edge=side=>bleedingEdge.map((irregular,i)=>{
          const a=i/(bleedingEdge.length-1)*1.48-.24;
          const reach=furthest*flood*irregular*1.16;
          return [x0+dx*a+nx*reach*side,y0+dy*a+ny*reach*side];
        });
        path(c,[...edge(-1),...edge(1).reverse()]);c.clip();
      }
      const liquor=c.createRadialGradient(w*.33,h*.4,0,w*.60,h*.55,.81*Math.hypot(w,h));
      liquor.addColorStop(0,'#b82840');liquor.addColorStop(.46,'#8c1b33');liquor.addColorStop(1,'#561026');
      c.fillStyle=liquor;c.fillRect(0,0,w,h);
      c.fillStyle='rgba(39,3,15,.09)';
      for(let y=0;y<h;y+=5*scale)c.fillRect(0,y,w,scale*.48);
      for(const [x,y,size,a] of grain){c.fillStyle=`rgba(255,139,147,${a*.7})`;c.fillRect(x,y,size*scale,size*.7*scale);}
      c.restore();
    }
    if(attack>0){
      const f=attack, fade=1-smooth((t-.34)/.24);
      if(fade>0){
        const x=move(x0,x1,f),y=move(y0,y1,f);
        const glow=c.createLinearGradient(x0,y0,x,y);
        glow.addColorStop(0,'rgba(179,155,173,0)'); glow.addColorStop(.34,`rgba(183,154,180,${fade*.53})`); glow.addColorStop(.84,`rgba(239,222,233,${fade*.90})`); glow.addColorStop(1,`rgba(255,247,245,${fade})`);
        c.lineCap='round'; c.shadowColor='#ff4b55'; c.shadowBlur=21*scale*fade;
        c.strokeStyle=glow;c.lineWidth=(3.8-2.4*split)*scale;
        c.beginPath();c.moveTo(x0,y0);c.lineTo(x,y);c.stroke();c.shadowBlur=0;
      }
    }
    for(const spark of sparks){
      const age=t-(.23+.14*spark.p);
      if(age<=0||age>=spark.lifetime)continue;
      const a=(1-age/spark.lifetime)**1.5*spark.hot;
      const xy=spark.speed*(age-.28*age*age)*spark.side;
      const x=x0+dx*spark.p+nx*xy+(dx/length)*spark.travel*age;
      const y=y0+dy*spark.p+ny*xy+(dy/length)*spark.travel*age+125*age*age;
      c.strokeStyle=`rgba(255,${springGreen(spark.hot)},114,${a})`;
      c.lineWidth=spark.size*(1-.4*age);c.beginPath();c.moveTo(x,y);c.lineTo(x-nx*spark.side*(2+spark.speed*.016),y-ny*spark.side*(2+spark.speed*.016)+2);c.stroke();
    }
    c.restore();
  };
}
function springGreen(w){return Math.round(100+w*120);}
