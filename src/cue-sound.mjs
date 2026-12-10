import {ICE} from './cue-ice.mjs';
let context;
const cap=.55;
export const supported=()=>Boolean(window.AudioContext||window.webkitAudioContext);
export function getCueSoundPreference(){try{return localStorage.getItem('departure-cue-sound')!=='off';}catch{return true;}}
export function saveCueSoundPreference(on){try{localStorage.setItem('departure-cue-sound',on?'on':'off');}catch{}}
export function activateCueSound(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!getCueSoundPreference())return null;
    context??=new Audio();
    if(context.state!=='running')void context.resume().catch(()=>{});
    return context;
  }catch{return null;}
}
function shapedNoise(rate,seconds,seed){
  let rng=seed|0,low=0;
  return Float32Array.from({length:Math.ceil(rate*seconds)},(_,i)=>{
    rng=(Math.imul(rng,1664525)+1013904223)|0;
    const x=(rng>>>0)/2147483648-1;
    low=low*.81+x*.19;
    const t=i/rate;
    return ((x-low)*.88+low*.12)*Math.exp(-t/(seconds*.24))*Math.min(1,t/.002);
  });
}
export function playCueSound(ctx,scene,theme='cinema'){
  if(!ctx||(theme==='cinema'&&!['ice','cut'].includes(scene)))return ()=>{};
  const origin=ctx.currentTime+.03, out=ctx.createGain(),nodes=[];
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-17;limiter.knee.value=12;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.18;
  out.gain.value=cap;out.connect(limiter);limiter.connect(ctx.destination);
  const link=n=>{nodes.push(n);return n;};
  function noise(time,dur,hz,gain,q=1,shape='bandpass'){
    const samples=shapedNoise(ctx.sampleRate,dur,970+Math.round(time*984));
    const pcm=ctx.createBuffer(1,samples.length,ctx.sampleRate);pcm.copyToChannel(samples,0);
    const source=link(ctx.createBufferSource()), filter=ctx.createBiquadFilter(), amp=ctx.createGain();
    source.buffer=pcm;filter.type=shape;filter.frequency.value=hz;filter.Q.value=q;amp.gain.value=gain;
    source.connect(filter);filter.connect(amp);amp.connect(out);source.start(origin+time);
  }
  function tone(time,freq,endFreq,gain,decay,wave='sine'){
    const at=origin+time,o=link(ctx.createOscillator()),amp=ctx.createGain();
    o.type=wave;o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(endFreq,at+decay*.88);
    amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(gain,at+.003);amp.gain.exponentialRampToValueAtTime(.0001,at+decay);
    o.connect(amp);amp.connect(out);o.start(at);o.stop(at+decay+.012);
  }
  if(theme==='horror'){
    tone(.05,56,47,.082,.72);noise(.12,.35,520,.12,.7);
    for(const t of [.42,.73]){tone(t,88,49,.18,.1,'triangle');noise(t,.1,290,.14,1.3);}
  }else if(theme==='thriller'){
    for(let i=0;i<5;i++){const t=.06+i*.16;tone(t,660+i*55,530+i*35,.13,.057,'triangle');}
    tone(.87,194,128,.13,.24);
  }else if(theme==='comic'){
    tone(.035,176,540,.21,.17,'triangle');tone(.13,510,215,.14,.18,'triangle');tone(.24,332,140,.075,.2);
  }else if(theme==='romance'){
    for(const [t,f] of [[.05,392],[.16,493.9],[.27,587.3],[.39,698.5]]){tone(t,f,f*.995,.085,.64);tone(t,f*2,f*1.99,.037,.37);}
  }else if(scene==='ice'){
    noise(.12,.54,4380,.14,.73,'highpass');
    for(const [n,f] of [[ICE.firstSnap,1720],[ICE.secondSnap,2100]]){
      noise(n,.12,f*2,.47,1.2);tone(n,f,f*.69,.18,.058,'triangle');
      noise(n+.049,.075,f*1.38,.24,1.65);
    }
    noise(ICE.split,.48,2740,.61,.71,'highpass');tone(ICE.split,186,54,.33,.27,'triangle');
    for(let i=0;i<16;i++){const at=ICE.split+.03+i*.038+(i%3)*.023,f=1500+((i*743)%3600);tone(at,f,f*.9,.12/(1+i*.1),.12+(i%5)*.026);noise(at,.055,f,.12,.88);}
  }else{
    noise(.19,.28,2920,.43,.81);tone(.25,396,109,.31,.22,'triangle');
    noise(.288,.19,5980,.43,1.5,'highpass');tone(.29,2590,1720,.18,.16);
  }
  return ()=>{
    const now=ctx.currentTime;
    out.gain.cancelScheduledValues(now);out.gain.setValueAtTime(Math.max(.0001,out.gain.value),now);out.gain.exponentialRampToValueAtTime(.0001,now+.03);
    for(const n of nodes)try{n.stop(now+.035);}catch{}
    setTimeout(()=>{out.disconnect();limiter.disconnect();},200);
  };
}
