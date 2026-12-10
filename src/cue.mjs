import {makeIce, ICE} from './cue-ice.mjs';
import {makeSlash} from './cue-slash.mjs';

const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

export function playCue(canvas,scene){
  const c=canvas.getContext('2d');
  if(!c)return ()=>{};
  const {width:w,height:h}=canvas.getBoundingClientRect();
  const dpr=Math.min(devicePixelRatio||1,1.85,Math.sqrt(2400000/Math.max(1,w*h)));
  canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
  c.scale(dpr,dpr);
  if(reducedMotion()||!w||!h)return ()=>{};
  let render,limit;
  if(scene==='ice'){render=makeIce(w,h);limit=ICE.finish;}
  else if(scene==='cut'){render=makeSlash(w,h);limit=1.32;}
  else{
    const gold=scene==='arrived';
    const motes=Array.from({length:36},(_,i)=>({
      x:((Math.sin(i*11.72)+1)*.5)*w,y:((Math.sin(i*41.1+.65)+1)*.5)*h,v:18+(i%11)*6,z:.7+(i%6)*.43,p:i*.37
    }));
    render=(ctx,t)=>motes.forEach(f=>{
      const a=Math.max(0,1-t/2.3)*(.24+Math.sin(t*4+f.p)*.14);
      ctx.fillStyle=gold?`rgba(229,255,176,${a})`:`rgba(221,252,247,${a})`;
      ctx.beginPath();ctx.arc(f.x+Math.sin(t*1.6+f.p)*13,f.y-t*f.v,f.z,0,Math.PI*2);ctx.fill();
    });limit=2.3;
  }
  const start=performance.now();
  let frame=0;
  function draw(at){
    const t=(at-start)/1000;c.clearRect(0,0,w,h);
    canvas.dataset.phase=scene==='ice'?(t<ICE.firstSnap?'frost':t<ICE.split?'crack':t<limit?'shatter':'complete'):scene==='cut'?(t<.205?'red':t<.39?'slice':t<limit?'split':'complete'):(t<limit?'drift':'complete');
    if(t>=limit)return;
    render(c,t);frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(frame);c.clearRect(0,0,w,h);delete canvas.dataset.phase;};
}
