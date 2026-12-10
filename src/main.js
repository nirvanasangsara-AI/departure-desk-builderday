import {createClient} from '@supabase/supabase-js';
import { presets, order, labels, seed, calculateDeparture, formatSeoul, formatEvent, guidance, nextStage, routeDecision } from './journey.mjs';
import {playCue} from './cue.mjs';
import {supported as cueAudioSupported,activateCueSound,getCueSoundPreference,saveCueSoundPreference,playCueSound} from './cue-sound.mjs';
import './style.css';

const el = id => document.getElementById(id);
const display = new URLSearchParams(location.search).get('view')==='display';
const valid = typeof import.meta.env.VITE_SUPABASE_URL==='string' && typeof import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY==='string' && import.meta.env.VITE_SUPABASE_URL.startsWith('https://') && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_');
const supabase=valid?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}}):null;
let state={...seed(),depart_at:calculateDeparture(seed())}, uid=null, channel=null, busy=true, joined=false, clock=null;
let cueCleanup=()=>{},cueAction=null;
if(display) document.body.classList.add('display-mode');
function setConnection(message,kind='waiting'){
  el('connection-text').textContent=message;
  el('connection').dataset.kind=kind;
}
function note(message){el('save-status').textContent=message;}
function locked(){return busy||display;}
function paint(){
  const p=presets[state.preset];
  const time=formatSeoul(state.depart_at);
  el('event-title').textContent=p.title;
  el('event-time').textContent=formatEvent(state.event_at);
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
async function mutate(update,full=false){
  if(locked())return;
  if(!supabase||!uid){
    const changed={...(full?{}:state),...update};
    changed.depart_at=calculateDeparture(changed);
    changed.updated_at=new Date().toISOString();
    useRow(changed);
    note('가상 체험에만 적용했습니다. 저장·다른 화면 동기화는 로그인 후 이용할 수 있습니다.');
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
  busy=false;
  setConnection(supabase?'공개 체험 · 저장 안 함':'공개 체험 · DB 미연결','waiting');
  note(display?'두 화면 동기화는 같은 브라우저에서 로그인한 뒤 이용하세요.':'계정 없이 체험할 수 있습니다. 저장·동기화는 로그인 후 이용하세요.');
  paint();
}
async function begin(){
  if(!supabase){preview();return;}
  try {
    const initial=await supabase.auth.getSession();
    if(initial.error)throw initial.error;
    uid=initial.data.session?.user.id??null;
    if(!uid){preview();return;}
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
    uid=null;preview();setConnection('DB 연결 오류 · 체험 모드','error');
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
  const copy={
    float:{kind:'01 / 준비',sticker:'ON DECK',title:'곧 출발할 시간이에요',detail:`${p.title}에 갈 준비를 해두세요. 입구는 ${p.entrance}입니다.`,timing:'권장 출발 시각',time:formatSeoul(scenario.depart_at),action:'확인했어요'},
    cut:{kind:'02 / 교통 지연',sticker:'SLASH!',title:'계속 가면 늦어요',detail:`${p.title} · ${d.detail.replace('\n',' / ')}. 다른 경로로 바꾸면 시간을 만회할 수 있어요.`,timing:'기존 경로의 권장 출발',time:formatSeoul(scenario.depart_at),action:apply&&d.offerAlternate?`대체 경로 선택 · ${d.recover}분 단축`:'대체 경로 알아보기'},
    ice:{kind:'03 / 지금 출발',sticker:'CRACK!',title:'지금 출발하세요',detail:`${p.title}에 맞추려면 지금 나가야 해요. 도착 후 ${p.entrance}로 가세요.`,timing:'지금 나갈 시각',time:formatSeoul(scenario.depart_at),action:state.stage==='planned'?'출발 시작':'확인했어요'},
    arrived:{kind:'04 / 현장 도착',sticker:'MADE IT',title:'현장에 도착했어요',detail:`${p.title} · ${p.entrance}. 실제로 참석했다면 개인 방문 기록에 표시할 수 있어요. 루마 공식 체크인은 별도입니다.`,timing:'행사 시작 시각',time:formatSeoul(scenario.event_at),action:state.stage==='arrived'?'개인 참석 기록':'확인했어요'}
  }[scene];
  dlg.dataset.scene=scene;
  for(const [id,value] of Object.entries({'cue-kind':copy.kind,'cue-sticker':copy.sticker,'cue-title':copy.title,'cue-detail':copy.detail,'cue-timing-label':copy.timing,'cue-time':copy.time,'cue-primary':copy.action}))el(id).textContent=value;
  cueAction=async()=>{
    if(display||busy)return;
    if(scene==='cut'){
      if(d.offerAlternate)await mutate({base_eta:d.alternateEta,delay_minutes:0});
    }else if(scene==='ice'&&state.stage==='planned')await mutate({stage:'en_route'});
    else if(scene==='arrived'&&state.stage==='arrived')await mutate({stage:'attended'});
  };
  el('cue-primary').hidden=display;
  dlg.showModal();
  const stopMotion=playCue(el('cue-canvas'),scene);
  const stopAudio=playCueSound(audio,scene);
  if(audio)dlg.dataset.audio=audio.state;else delete dlg.dataset.audio;
  if(audio&&audio.state!=='running')audio.addEventListener('statechange',()=>{if(dlg.open&&dlg.dataset.scene===scene)dlg.dataset.audio=audio.state;},{once:true});
  cueCleanup=()=>{stopMotion();stopAudio();delete dlg.dataset.audio;};
}
el('cue-primary').addEventListener('click',async()=>{const action=cueAction;el('motion-cue').close();if(action)await action();});
el('cue-close').addEventListener('click',()=>el('motion-cue').close());
el('motion-cue').addEventListener('close',()=>{cueCleanup();cueCleanup=()=>{};});
document.querySelectorAll('[data-cue]').forEach(b=>b.addEventListener('click',()=>{
  const scene=b.dataset.cue;
  const s=scene==='cut'?{...state,stage:'planned',base_eta:presets[state.preset].base_eta,delay_minutes:13}:state;
  const audio=['ice','cut'].includes(scene)?activateCueSound():null;
  openCue(scene,{...s,depart_at:calculateDeparture(s)},scene==='cut',audio);
}));
el('preset').addEventListener('change',e=>mutate(seed(e.target.value),true));
el('traffic').addEventListener('click',async()=>{
  const newDelay=state.delay_minutes?0:13;
  await mutate({base_eta:presets[state.preset].base_eta,delay_minutes:newDelay});
  if(newDelay&&state.delay_minutes&&state.stage==='planned'&&routeDecision(state).offerAlternate)openCue('cut',state,true);
});
el('route').addEventListener('click',()=>{const d=routeDecision(state,clock);if(d.offerAlternate)mutate({base_eta:d.alternateEta,delay_minutes:0});});
el('advance').addEventListener('click',async()=>{
  const next=nextStage(state.stage);
  await mutate({stage:next});
  if(next==='arrived'&&state.stage==='arrived')openCue('arrived');
});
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
