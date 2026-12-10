const minute = 60000;
export const presets = {
  builder: { title:'라임 빌더 모임', place:'가상 라임타워', entrance:'동쪽 정문 · B동 3층', note:'정문에서 엘리베이터를 타고 3층 안내데스크로.', base_eta:34, buffer_minutes:10, hour:19, min:30, day:0 },
  meetup: { title:'모래 디자인 세션', place:'가상 모래 아트홀', entrance:'지하철 연결통로 · 2층 A홀', note:'연결통로 끝 파란 표지판에서 오른쪽 계단으로.', base_eta:27, buffer_minutes:8, hour:20, min:0, day:0 },
  tour: { title:'스튜디오 데모', place:'가상 달빛 스튜디오', entrance:'서쪽 출입구 · 1층 로비', note:'건물 서쪽 회전문 옆 방문자 데스크에서 체크인.', base_eta:18, buffer_minutes:12, hour:10, min:30, day:1 }
};
export const order=['planned','en_route','arrived','attended'];
export const labels={planned:'출발 전',en_route:'이동 중',arrived:'도착',attended:'참석 기록됨'};
export function eventFor(preset,now=new Date()){
  const p=presets[preset];
  if(!p)throw new TypeError('Unknown demo event');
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
  if(state.stage==='attended')return '참석 기록 완료 · 출발 알림 종료';
  const total=state.base_eta+state.delay_minutes;
  return clock!==null && clock>=Date.parse(state.depart_at)
    ? '지금 출발할 시간입니다 · 가상 알림'
    : `이동 ${total}분 + 체크인 여유 ${state.buffer_minutes}분`;
}
export function nextStage(stage){return order[Math.min(order.indexOf(stage)+1,order.length-1)];}
