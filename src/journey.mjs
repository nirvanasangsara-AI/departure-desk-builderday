const minute = 60000;
export const presets = {
  builder: { title:'라임 빌더 모임', place:'가상 라임타워', entrance:'동쪽 정문 · B동 3층', note:'정문에서 엘리베이터를 타고 3층 안내데스크로.', base_eta:34, buffer_minutes:10, hour:19, min:30, day:0 },
  meetup: { title:'모래 디자인 세션', place:'가상 모래 아트홀', entrance:'지하철 연결통로 · 2층 A홀', note:'연결통로 끝 파란 표지판에서 오른쪽 계단으로.', base_eta:27, buffer_minutes:8, hour:20, min:0, day:0 },
  seoul: { title:'Supabase Builder Day × Devin: Seoul', place:'강남파이낸스플라자 · AB180', entrance:'테헤란로 419 · 20층 AB180', note:'선릉역 10번 출구에서 테헤란로 419로. 건물에 들어가 엘리베이터로 20층.', base_eta:34, buffer_minutes:10, replayAt:'2026-12-10T18:30:00+09:00' },
  tour: { title:'스튜디오 데모', place:'가상 달빛 스튜디오', entrance:'서쪽 출입구 · 1층 로비', note:'건물 서쪽 회전문 옆 방문자 데스크에서 체크인.', base_eta:18, buffer_minutes:12, hour:10, min:30, day:1 }
};
export const order=['planned','en_route','arrived','attended'];
export const labels={planned:'출발 전',en_route:'이동 중',arrived:'도착',attended:'참석 기록됨'};
export function eventFor(preset,now=new Date()){
  const p=presets[preset];
  if(!p)throw new TypeError('Unknown demo event');
  if(p.replayAt)return new Date(p.replayAt).toISOString();
  const seoul=new Date(now.getTime()+9*3600000);
  const instant=Date.UTC(seoul.getUTCFullYear(),seoul.getUTCMonth(),seoul.getUTCDate()+p.day,p.hour-9,p.min);
  return new Date(instant<=now.getTime() ? instant+86400000 : instant).toISOString();
}
export function seed(preset='builder',now=new Date()){
  const p=presets[preset];
  const event_at=eventFor(preset,now);
  return {preset,event_at,base_eta:p.base_eta,buffer_minutes:p.buffer_minutes, delay_minutes:0,stage:'planned'};
}
export function calculateDeparture(state) {
  return new Date(Date.parse(state.event_at)-(state.base_eta+state.buffer_minutes+state.delay_minutes)*minute).toISOString();
}
export function formatSeoul(value) {
  return new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Seoul'}).format(new Date(value));
}
export function formatEvent(value,now=new Date()) {
  const local = input => new Intl.DateTimeFormat('en-CA',{dateStyle:'short',timeZone:'Asia/Seoul'}).format(new Date(input));
  return (local(value) === local(now) ? '오늘 ' : '내일 ') + formatSeoul(value) + ' 시작';
}
export function guidance(state,clock=null) {
  if(state.stage==='en_route')return '이동 중 · 출발 알림 종료';
  if(state.stage==='arrived')return '현장 도착 · 실제 참석은 별도 확인';
  if(state.stage==='attended')return '개인 참석 기록 완료 · 루마 공식 체크인과 별도';
  const total=state.base_eta+state.delay_minutes;
  return clock!==null && clock>=Date.parse(state.depart_at)
    ? '지금 출발할 시간입니다 · 가상 알림'
    : `이동 ${total}분 + 체크인 여유 ${state.buffer_minutes}분`;
}
export function nextStage(stage){return order[Math.min(order.indexOf(stage)+1,order.length-1)];}

export function routeDecision(state, simulatedNow=null) {
  const p=presets[state.preset];
  const now=simulatedNow??(Date.parse(state.event_at)-50*minute);
  const readyEta=state.base_eta+state.delay_minutes+state.buffer_minutes;
  const ready=now+readyEta*minute;
  const margin=Math.round((Date.parse(state.event_at)-ready)/minute);
  const alternateEta=p.base_eta+3;
  const recover=state.base_eta+state.delay_minutes-alternateEta;
  const offerAlternate=state.stage==='planned'&&state.delay_minutes>0&&recover>0;
  const altReady=now+(alternateEta+state.buffer_minutes)*minute;
  const tag=`상황 판단 · 가상 현재 ${formatSeoul(now)}`;
  if(state.stage!=='planned')return {tag:'여정 진행',title:labels[state.stage],detail:'이동 상태를 업데이트하면 출발 안내가 자동으로 종료됩니다.',kind:'ok',offerAlternate:false,recover,alternateEta};
  return {tag,title:margin<0?'이 경로로는 늦어요':margin===0?'지금 바로 나가세요':'시간 안에 도착할 수 있어요',
    detail:`체크인 완료 예상 ${formatSeoul(ready)} · ${margin<0?`${-margin}분 늦음`:`${margin}분 여유`}${offerAlternate?`
대체 경로: ${formatSeoul(altReady)} · ${recover}분 단축`:''}`,
    kind:margin<0?'late':'ok',offerAlternate,recover,alternateEta};
}
