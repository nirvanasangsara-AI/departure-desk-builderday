import {createClient} from '@supabase/supabase-js';
import { presets, order, labels, seed, calculateDeparture, formatSeoul, formatEvent, guidance, nextStage } from './journey.mjs';
import './style.css';

const el = id => document.getElementById(id);
const display = new URLSearchParams(location.search).get('view')==='display';
const valid = typeof import.meta.env.VITE_SUPABASE_URL==='string' && typeof import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY==='string' && import.meta.env.VITE_SUPABASE_URL.startsWith('https://') && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_');
const supabase=valid?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}}):null;
let state={...seed(),depart_at:calculateDeparture(seed())}, uid=null, channel=null, busy=true, joined=false, clock=null;
if(display) document.body.classList.add('display-mode');
function setConnection(message,kind='waiting'){
  el('connection-text').textContent=message;
  el('connection').dataset.kind=kind;
}
function note(message){el('save-status').textContent=message;}
function locked(){return busy||display||(supabase&&!uid);}
function paint(){
  const p=presets[state.preset];
  const time=formatSeoul(state.depart_at);
  el('event-title').textContent=p.title;
  el('event-time').textContent=formatEvent(state.event_at);
  el('event-place').textContent=p.place;
  el('stage-pill').textContent=labels[state.stage];
  el('stage-pill').dataset.stage=state.stage;
  el('leave-label').textContent=state.stage==='planned'?'권장 출발 시각':'계산된 출발 시각';
  el('leave-time').textContent=time;
  const msg=guidance(state,clock);
  el('advisory').textContent=msg;
  el('advisory').classList.toggle('alerting',msg.startsWith('지금'));
  el('entrance').textContent=p.entrance;
  el('entrance-note').textContent=p.note;
  el('preset').value=state.preset;
  el('traffic').textContent=state.delay_minutes?'교통 지연 해제':'교통 지연 +13분';
  el('test-clock').textContent=clock===null?'출발 시각 시험':'시험 알림 끄기';
  el('test-clock').disabled=locked()||state.stage!=='planned';
  el('advance').textContent={planned:'출발하기',en_route:'도착 확인',arrived:'참석 기록',attended:'참석 기록 완료'}[state.stage];
  el('advance').disabled=locked()||state.stage==='attended';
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
      payload=>{ if(payload.new?.owner_id===uid){useRow(payload.new);note('Supabase Realtime 업데이트 수신');} })
    .subscribe(status=>{
      joined=status==='SUBSCRIBED';
      if(joined){setConnection('Supabase 실시간 연결','live');load().catch(()=>{});}
      else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){setConnection('저장소 연결 · 실시간 재연결 중','waiting');}
    });
}
async function mutate(update,full=false){
  if(busy||display||(supabase&&!uid))return;
  if(!supabase){
    const changed={...(full?{}:state),...update};
    changed.depart_at=calculateDeparture(changed);
    changed.updated_at=new Date().toISOString();
    useRow(changed);
    note('이 화면에서만 적용됐습니다. DB 저장·다른 탭 동기화는 미연결입니다.');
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
async function begin(){
  if(!supabase){
    busy=false;
    el('mirror').hidden=true;
    setConnection('미리보기 · DB 미연결','waiting');
    note('이 화면에서만 계산을 시험할 수 있어요. DB 저장과 실시간 동기화는 미연결입니다.');
    paint();return;
  }
  try {
    const initial=await supabase.auth.getSession();
    let session=initial.data.session;
    if(!session){
      const auth=await supabase.auth.signInAnonymously();
      if(auth.error)throw auth.error;
      session=auth.data.session;
    }
    uid=session?.user.id;
    if(!uid)throw new Error('No session');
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
    setConnection('Supabase 연결 오류','error');note('연결하지 못했습니다. 페이지를 새로고침해 다시 시도하세요.');busy=true;paint();
  }
}
el('preset').addEventListener('change',e=>mutate(seed(e.target.value),true));
el('traffic').addEventListener('click',()=>mutate({delay_minutes:state.delay_minutes?0:13}));
el('advance').addEventListener('click',()=>mutate({stage:nextStage(state.stage)}));
el('replay').addEventListener('click',()=>mutate(seed(state.preset),true));
el('test-clock').addEventListener('click',()=>{clock=clock===null?Date.parse(state.depart_at):null;paint();});
window.addEventListener('focus',()=>{if(uid&&!busy)load().catch(()=>{});});
paint();begin();
