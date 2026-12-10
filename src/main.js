import {createClient} from '@supabase/supabase-js';
import { presets, order, labels, seed, calculateDeparture, formatSeoul, formatEvent, guidance, nextStage, routeDecision } from './journey.mjs';
import {routeSteps,stepAt,journeyRouteKey,gestureStart,gestureMove} from './route-guide.mjs';
import {playCue} from './cue.mjs';
import {playGenre} from './cue-genre-motion.mjs';
import {normalizeTheme,themeName,themes,copyForTheme,shakeGesture} from './cue-themes.mjs';
import {supported as cueAudioSupported,activateCueSound,getCueSoundPreference,saveCueSoundPreference,playCueSound} from './cue-sound.mjs';
import {initParking} from './parking.mjs';
import './style.css';

const el = id => document.getElementById(id);
const display = new URLSearchParams(location.search).get('view')==='display';
const valid = typeof import.meta.env.VITE_SUPABASE_URL==='string' && typeof import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY==='string' && import.meta.env.VITE_SUPABASE_URL.startsWith('https://') && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_');
const supabase=valid?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}}):null;
let state={...seed(),depart_at:calculateDeparture(seed())}, uid=null, channel=null, busy=true, joined=false, clock=null;
let cueCleanup=()=>{},cueAction=null,gesture=null,sensorGesture=null,clearTimer=0,genreSweep=()=>{};
let sensorOn=false, theme='cinema';
try{theme=normalizeTheme(new URLSearchParams(location.search).get('theme')||localStorage.getItem(themeName));}catch{}
el('cue-theme').value=theme;
el('cue-theme').addEventListener('change',e=>{
  theme=normalizeTheme(e.target.value);
  try{localStorage.setItem(themeName,theme);}catch{}
  const current=new URL(location.href);
  if(current.searchParams.has('theme')){current.searchParams.delete('theme');history.replaceState(null,'',current);}
});
const canUseSensor=Boolean(window.DeviceMotionEvent&&matchMedia('(pointer: coarse)').matches);
el('cue-motion').hidden=!canUseSensor;
el('cue-motion').addEventListener('click',async()=>{
  if(!canUseSensor)return;
  const btn=el('cue-motion'),status=el('cue-motion-status');
  try{
    if(sensorOn){sensorOn=false;status.textContent='기기 흔들기가 꺼졌습니다.';}
    else{
      const ask=window.DeviceMotionEvent.requestPermission;
      sensorOn=typeof ask!=='function'||await window.DeviceMotionEvent.requestPermission()==='granted';
      status.textContent=sensorOn?'정지한 상태에서 알림이 열렸을 때만 반응합니다.':'센서 권한이 없어요. 화면을 옆으로 밀어서 닫을 수 있습니다.';
    }
  }catch{sensorOn=false;status.textContent='현재 브라우저에서는 화면을 옆으로 밀어 닫으세요.';}
  btn.setAttribute('aria-pressed',String(sensorOn));
  btn.textContent=sensorOn?'휴대폰 흔들기 끄기':'휴대폰 흔들기 켜기';
});
const seoulDemo=!display&&new URLSearchParams(location.search).get('demo')==='seoul';
function routeIndex(){
  try{return stepAt(state.preset,Number(sessionStorage.getItem(journeyRouteKey(state))));}catch{return 0;}
}
function changeRouteStep(delta){
  if(locked()||state.stage!=='en_route')return;
  try{sessionStorage.setItem(journeyRouteKey(state),String(stepAt(state.preset,routeIndex()+delta)));}catch{return;}
  paintGuide();
}
function paintGuide(){
  const guide=el('guide'), active=state.stage==='en_route';
  guide.hidden=!active;
  if(!active)return;
  const steps=routeSteps(state.preset), i=routeIndex();
  el('guide-context').textContent=state.preset==='seoul'?'행사 가는 길 · 단계별 안내':'이동 안내 · 가상 동선';
  el('route-ticket').replaceChildren(...steps.slice(1).map(([label],k)=>{
    const span=document.createElement('span');
    span.textContent=k===0?label.split(' ').at(-1):label;
    if(k===(i>=2?2:1))span.className='ticket-focus';
    return span;
  }));
  el('guide-count').textContent=`${i+1} / ${steps.length}`;
  el('guide-places').replaceChildren(...steps.map(([label],k)=>{
    const li=document.createElement('li');li.textContent=label;
    if(k===i)li.setAttribute('aria-current','step');
    return li;
  }));
  el('guide-instruction').textContent=steps[i][1];
  el('guide-controls').hidden=display;
  el('guide-prev').disabled=locked()||i===0;
  el('guide-next').disabled=locked()||i===steps.length-1;
  el('guide-arrive').disabled=locked();
}
if(display) document.body.classList.add('display-mode');
function setConnection(message,kind='waiting'){
  el('connection-text').textContent=message;
  el('connection').dataset.kind=kind;
}
function note(message){el('save-status').textContent=message;}
function locked(){return busy||display;}
function paint(){
  paintGuide();
  const p=presets[state.preset];
  const time=formatSeoul(state.depart_at);
  el('event-title').textContent=p.title;
  const seoul=state.preset==='seoul';
  el('event-time').textContent=seoul?'12/10(목) 18:30 체크인 · 재현':formatEvent(state.event_at);
  el('demo-tag').textContent=seoul?'실제 행사 장소 · 경로 재현':'가상 일정 데모';
  el('venue-links').hidden=!seoul;
  el('seoul-option').disabled=Boolean(uid);
  el('event-place').textContent=p.place;
  el('stage-pill').textContent=labels[state.stage];
  el('visit-note').hidden=state.stage!=='attended';
  el('stage-pill').dataset.stage=state.stage;
  el('leave-label').textContent=state.stage==='planned'?'권장 출발 시각':'계산된 출발 시각';
  el('leave-time').textContent=time;
  const msg=guidance(state,clock);
  el('advisory').textContent=msg;
  el('advisory').classList.toggle('alerting',msg.startsWith('지금'));
  el('entrance').textContent=p.entrance;
  el('entrance-note').textContent=p.note;
  el('preset').value=state.preset;
  const decision=routeDecision(state,clock);
  el('decision-title').textContent=decision.title;
  el('decision-detail').textContent=decision.detail;
  el('decision-tag').textContent=decision.tag;
  el('decision-title').parentElement.dataset.kind=decision.kind;
  el('route').hidden=!decision.offerAlternate;
  el('route').disabled=locked();
  el('route').textContent=`대체 경로로 전환 · ${decision.recover}분 단축`;
  el('traffic').textContent=state.delay_minutes?'교통 지연 해제':'교통 지연 +13분';
  el('auth-box').hidden=!supabase||Boolean(uid)||display;
  el('sign-out').hidden=!supabase||!uid||display;
  el('mirror').hidden=!uid||display;
  el('test-clock').textContent='출발 알림 시험';
  el('test-clock').disabled=locked()||state.stage!=='planned';
  el('advance').textContent={planned:'출발하기',en_route:'도착 확인',arrived:'참석 기록',attended:'참석 기록 완료'}[state.stage];
  el('advance').disabled=locked()||state.stage==='attended';
  document.querySelectorAll('[data-cue]').forEach(e=>e.disabled=locked());
  for(const id of ['preset','traffic','replay']) el(id).disabled=locked();
  document.querySelectorAll('[data-step]').forEach(e=>e.classList.toggle('on',order.indexOf(e.dataset.step)<=order.indexOf(state.stage)));
}
function useRow(row){
  if(!row?.depart_at || !presets[row.preset] || !order.includes(row.stage))return;
  if(state.updated_at && row.updated_at && Date.parse(row.updated_at)<Date.parse(state.updated_at))return;
  if(row.depart_at!==state.depart_at||row.stage!==state.stage)clock=null;
  if(state.stage!=='en_route'&&row.stage==='en_route')try{sessionStorage.removeItem(journeyRouteKey(row));}catch{}
  state=row;paint();
}
async function load(){
  const {data,error}=await supabase.from('departure_journeys').select().eq('owner_id',uid).maybeSingle();
  if(error)throw error;
  if(data)useRow(data);
  return data;
}
function watch(){
  if(channel)return;
  channel=supabase.channel('departure-watch-'+uid)
    .on('postgres_changes',{event:'*',schema:'public',table:'departure_journeys',filter:'owner_id=eq.'+uid},
      payload=>{
        if(payload.new?.owner_id!==uid)return;
        const wasDelayed=state.delay_minutes>0;
        useRow(payload.new);note('Supabase Realtime 업데이트 수신');
        if(display&&!wasDelayed&&state.delay_minutes&&state.stage==='planned'&&routeDecision(state).offerAlternate)openCue('cut',state);
      })
    .subscribe(status=>{
      joined=status==='SUBSCRIBED';
      if(joined){setConnection('Supabase 실시간 연결','live');load().catch(()=>{});}
      else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){setConnection('저장소 연결 · 실시간 재연결 중','waiting');}
    });
}
async function calculatePreview(changed){
  if(!supabase||uid||display)return null;
  const request=supabase.rpc('preview_departure',{
    p_preset:changed.preset==='seoul'?'builder':changed.preset,p_event_at:changed.event_at,
    p_base_eta:changed.base_eta,p_buffer_minutes:changed.buffer_minutes,p_delay_minutes:changed.delay_minutes
  });
  const {data,error}=await request.abortSignal(AbortSignal.timeout(3500));
  return !error&&typeof data==='string'&&Number.isFinite(Date.parse(data))?data:null;
}
async function applyPreview(changed){
  busy=true;paint();
  if(supabase&&!display){setConnection('Supabase 계산 요청 중','waiting');note('이 예시는 일정 정보를 저장하지 않습니다.');}
  try{
    const remote=await calculatePreview(changed).catch(()=>null);
    changed.depart_at=remote??calculateDeparture(changed);
    changed.updated_at=new Date().toISOString();
    useRow(changed);
    setConnection(remote?'Supabase 실시간 계산 · 저장 안 함':'공개 체험 · 기기에서 계산',remote?'live':'waiting');
    note(remote?'출발 시각을 Supabase Postgres에서 방금 계산했습니다. 로그인하면 상태를 저장·동기화할 수 있습니다.':display?'두 화면 동기화는 로그인한 뒤 이용하세요.':'서버 계산을 확인하지 못해 기기에서 계산했습니다. 저장·동기화는 로그인 후 이용할 수 있습니다.');
  }finally{busy=false;paint();}
}
async function mutate(update,full=false){
  if(locked())return;
  if(!supabase||!uid){
    if(full)clock=null;
    await applyPreview({...(full?{}:state),...update});
    return;
  }
  busy=true;paint();note('Supabase에 저장 중…');
  try{
    const table=supabase.from('departure_journeys');
    const req=full?table.upsert({owner_id:uid,...update},{onConflict:'owner_id'}):table.update(update).eq('owner_id',uid);
    const {data,error}=await req.select().single();
    if(error)throw error;
    useRow(data);note('Supabase DB 저장 완료');
  }catch{note('저장에 실패했습니다. 다시 시도해 주세요.');}
  finally{busy=false;paint();}
}
function preview(){
  if(seoulDemo&&state.preset!=='seoul'){
    const s=seed('seoul');
    useRow({...s,depart_at:calculateDeparture(s)});
  }
  return applyPreview({...state});
}
async function begin(){
  if(!supabase){preview();return;}
  try {
    const initial=await supabase.auth.getSession();
    if(initial.error)throw initial.error;
    uid=initial.data.session?.user.id??null;
    if(!uid){await preview();return;}
    setConnection('Supabase 저장소 연결','waiting');
    let row=await load();
    if(!row){
      const {data,error}=await supabase.from('departure_journeys').insert({owner_id:uid,...seed()}).select().single();
      if(error){row=await load();if(!row)throw error;}
      else useRow(data);
    }
    note('가상 일정이 Supabase에 저장되었습니다.');
    busy=false;paint();watch();
  }catch{
    uid=null;await preview();setConnection('로그인 저장소 연결 오류 · 공개 체험','error');
    note('저장소에 연결하지 못했습니다. 이 화면에서는 체험을 계속할 수 있습니다.');
  }
}
el('auth-form').addEventListener('submit',async e=>{
  e.preventDefault(); if(!supabase||busy)return;
  const button=el('auth-submit');button.disabled=true;
  try {
    const {error}=await supabase.auth.signInWithPassword({email:el('auth-email').value.trim(),password:el('auth-password').value});
    el('auth-password').value='';
    if(error)throw error;
    await begin();
  }catch{note('로그인하지 못했습니다. 계정과 비밀번호를 확인하세요.');}
  finally{button.disabled=false;}
});
el('sign-out').addEventListener('click',async()=>{
  if(!supabase||!uid)return;
  const {error}=await supabase.auth.signOut({scope:'local'});
  if(error){note('로그아웃하지 못했습니다. 다시 시도해 주세요.');return;}
  if(channel)await supabase.removeChannel(channel);
  uid=null;channel=null;clock=null;state={...seed(),depart_at:calculateDeparture(seed())};preview();
});
function openCue(scene,scenario=state,apply=false,audio=null){
  const dlg=el('motion-cue');
  if(dlg.open)return;
  const p=presets[scenario.preset];
  const d=routeDecision(scenario);
  const departure=formatSeoul(scenario.depart_at);
  const baseCopy={
    float:{lead:'슬슬',hit:'준비.',detail:`출발 5분 전 · ${departure} 출발 · ${p.entrance}`,action:'지금 출발한다'},
    cut:{lead:'길을',hit:'바꿔.',quote:'이 길로 가면 내년에 도착합니다. 농담이에요.',detail:`${d.detail.split('\n')[0]} · 다른 길로 ${d.recover}분 단축`,action:'다른 길로 간다'},
    ice:{lead:'지금',hit:'나가.',quote:'지금 안 나가면 다음 시즌에 만나요.',detail:`${departure} 출발 · ${p.entrance}`,action:'나간다'},
    arrived:{lead:'여기',hit:'도착.',detail:`${p.title} · ${routeSteps(scenario.preset).at(-1)[0]}`,action:'개인 참석 기록'}
  }[scene];
  const copy=copyForTheme(theme,scene,baseCopy);
  dlg.dataset.scene=scene;
  dlg.dataset.theme=theme;
  el('cue-genre-label').textContent=theme==='cinema'?'':themes[theme].name+(scene==='float'?' · 출발 5분 전':'');
  el('cue-gesture-text').textContent=sensorOn?'기기를 살짝 흔들거나 화면을 밀어 닫기':'화면을 옆으로 밀거나 마우스를 좌우로 움직여 닫기';
  el('cue-quote').hidden=!copy.quote;
  el('cue-quote').textContent=copy.quote?`“${copy.quote}”`:'';
  el('cue-gesture').hidden=theme==='cinema'&&!['cut','ice'].includes(scene);
  gesture=null;
  for(const [id,value] of Object.entries({'cue-lead':copy.lead,'cue-hit':copy.hit,'cue-detail':copy.detail,'cue-primary':copy.action}))el(id).textContent=value;
  cueAction=async()=>{
    if(display||busy)return;
    if(scene==='cut'){
      if(d.offerAlternate)await mutate({base_eta:d.alternateEta,delay_minutes:0});
    }else if(['ice','float'].includes(scene)&&state.stage==='planned')await mutate({stage:'en_route'});
    else if(scene==='arrived'&&state.stage==='arrived')await mutate({stage:'attended'});
  };
  el('cue-primary').hidden=display||(['ice','float'].includes(scene)&&state.stage!=='planned')||(scene==='arrived'&&state.stage!=='arrived');
  dlg.showModal();
  const canvas=el('cue-canvas');
  const genre=theme==='cinema'?{stop:playCue(canvas,scene),sweep:()=>{}}:playGenre(canvas,theme);
  genreSweep=genre.sweep;
  const stopAudio=playCueSound(audio,scene,theme);
  if(audio)dlg.dataset.audio=audio.state;else delete dlg.dataset.audio;
  if(audio&&audio.state!=='running')audio.addEventListener('statechange',()=>{if(dlg.open&&dlg.dataset.scene===scene)dlg.dataset.audio=audio.state;},{once:true});
  cueCleanup=()=>{genre.stop();genreSweep=()=>{};stopAudio();delete dlg.dataset.audio;};
}
el('cue-primary').addEventListener('click',async()=>{const action=cueAction;el('motion-cue').close();if(action)await action();});
el('cue-close').addEventListener('click',()=>el('motion-cue').close());
const modal=el('motion-cue');
modal.addEventListener('close',()=>{cueCleanup();cueCleanup=()=>{};gesture=null;sensorGesture=null;clearTimeout(clearTimer);clearTimer=0;delete modal.dataset.gesture;delete modal.dataset.clearing;});
function animateDismiss(){
  if(!modal.open||modal.dataset.clearing)return;
  if(modal.dataset.theme==='cinema'||matchMedia('(prefers-reduced-motion: reduce)').matches){modal.close();return;}
  modal.dataset.clearing='true';genreSweep();clearTimer=window.setTimeout(()=>{if(modal.open)modal.close();},460);
}
const permitsGesture=e=>modal.open&&!modal.dataset.clearing&&(modal.dataset.theme!=='cinema'||['cut','ice'].includes(modal.dataset.scene))&&!e.target.closest('button,a,input,select,textarea');
window.addEventListener('devicemotion',e=>{
  if(!sensorOn||!modal.open||modal.dataset.clearing||document.hidden)return;
  const result=shakeGesture(sensorGesture,e,performance.now());sensorGesture=result.next;
  if(result.done)animateDismiss();
});
modal.addEventListener('pointerdown',e=>{
  if(!permitsGesture(e)||e.pointerType!=='touch')return;
  gesture=gestureStart(e.clientX,e.timeStamp);modal.dataset.gesture='touch';
});
modal.addEventListener('pointermove',e=>{
  if(!permitsGesture(e)||(e.pointerType!=='touch'&&e.pointerType!=='mouse'))return;
  if(e.pointerType==='touch'&&!gesture)return;
  const now=e.timeStamp;
  if(!gesture||modal.dataset.gesture!==e.pointerType){gesture=gestureStart(e.clientX,now);modal.dataset.gesture=e.pointerType;return;}
  const result=gestureMove(gesture,e.clientX,now,e.pointerType);gesture=result.next;
  if(result.done)animateDismiss();
});
for(const ev of ['pointerup','pointercancel'])modal.addEventListener(ev,e=>{if(e.pointerType==='touch')gesture=null;});
document.querySelectorAll('[data-cue]').forEach(b=>b.addEventListener('click',()=>{
  const scene=b.dataset.cue;
  const s=scene==='cut'?{...state,stage:'planned',base_eta:presets[state.preset].base_eta,delay_minutes:13}:state;
  const audio=theme!=='cinema'||['ice','cut'].includes(scene)?activateCueSound():null;
  openCue(scene,{...s,depart_at:calculateDeparture(s)},scene==='cut',audio);
}));
el('preset').addEventListener('change',e=>mutate(seed(e.target.value),true));
el('traffic').addEventListener('click',async()=>{
  const newDelay=state.delay_minutes?0:13;
  await mutate({base_eta:presets[state.preset].base_eta,delay_minutes:newDelay});
  if(newDelay&&state.delay_minutes&&state.stage==='planned'&&routeDecision(state).offerAlternate)openCue('cut',state,true);
});
el('route').addEventListener('click',()=>{const d=routeDecision(state,clock);if(d.offerAlternate)mutate({base_eta:d.alternateEta,delay_minutes:0});});
async function advanceJourney(){
  const next=nextStage(state.stage);
  await mutate({stage:next});
  if(next==='arrived'&&state.stage==='arrived')openCue('arrived');
}
el('advance').addEventListener('click',advanceJourney);
el('guide-arrive').addEventListener('click',advanceJourney);
el('guide-prev').addEventListener('click',()=>changeRouteStep(-1));
el('guide-next').addEventListener('click',()=>changeRouteStep(1));
el('replay').addEventListener('click',()=>mutate(seed(state.preset),true));
el('test-clock').addEventListener('click',()=>{const audio=activateCueSound();clock=Date.parse(state.depart_at);paint();openCue('ice',state,false,audio);});
function paintCueSound(){
  const button=el('cue-sound');
  button.hidden=!cueAudioSupported();
  const on=getCueSoundPreference();
  button.textContent=on?'효과음 켜짐':'효과음 꺼짐';
  button.setAttribute('aria-pressed',String(on));
}
el('cue-sound').addEventListener('click',()=>{saveCueSoundPreference(!getCueSoundPreference());paintCueSound();});
paintCueSound();
window.addEventListener('focus',()=>{if(uid&&!busy)load().catch(()=>{});});
paint();begin();

initParking();
