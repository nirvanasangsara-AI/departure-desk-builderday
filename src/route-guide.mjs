const places={
  builder:[['지하 2층 · D-12','주차구역 D-12에서 주황색 B동 표시를 따라가세요.'],['라임타워 B동','B동 로비에서 오른쪽 엘리베이터를 타세요.'],['3층','엘리베이터에서 내리면 왼쪽 복도로 가세요.'],['307호','복도 끝 307호 앞에서 도착을 확인하세요.']],
  meetup:[['지하철 연결통로','연결통로의 파란 표지판을 따라가세요.'],['모래 아트홀 A동','A동 로비에서 오른쪽 계단을 이용하세요.'],['2층','계단에서 올라와 A홀 방향으로 이동하세요.'],['A홀','A홀 앞에 서면 도착을 확인하세요.']],
  seoul:[['선릉역 10번 출구','역 안에서 10번 출구 표지를 따라가세요. 반대편이라면 역 지하 통로나 보행 신호가 있는 횡단보도를 이용하세요.'],['강남파이낸스플라자','테헤란로를 따라 삼성역·포스코사거리 방면으로 걸어서 419번 건물 표지를 확인하세요. 현장 출입구 안내를 따르세요.'],['20층','로비에서 엘리베이터를 타고 20층으로 올라가세요. 출입 제한이 있으면 로비 안내에 문의하세요.'],['AB180','20층에서 AB180(Airbridge) 표지와 주최자 안내를 확인하세요. Luma 체크인은 별도입니다.']],
  tour:[['지상 주차장 · C-03','C-03에서 서쪽 출입구로 이동하세요.'],['달빛 스튜디오 A동','서쪽 회전문으로 들어가세요.'],['1층','방문자 안내 데스크를 지나 복도를 따라가세요.'],['104호','104호 스튜디오 앞에서 도착을 확인하세요.']],
};
export function routeSteps(preset){return places[preset]??places.builder;}
export function stepAt(preset,index){return Math.max(0,Math.min(routeSteps(preset).length-1,Number.isInteger(index)?index:0));}
export function journeyRouteKey(state){return 'departure:route:'+state.preset+':'+state.event_at;}
export function gestureStart(x,t){return {x0:x,anchor:x,dir:0,travel:0,reversals:0,t};}
export function gestureMove(previous,x,t,kind){
  if(!previous||t-previous.t>2300)return {progress:0,done:false,next:gestureStart(x,t)};
  const delta=x-previous.anchor, threshold=kind==='touch'?13:24;
  if(Math.abs(delta)<threshold)return {progress:0,done:false,next:previous};
  const dir=Math.sign(delta), reversals=previous.reversals+(previous.dir&&dir!==previous.dir?1:0);
  const travel=previous.travel+Math.abs(delta);
  const next={...previous,dir,anchor:x,travel,reversals};
  const progress=Math.min(1,kind==='touch'?Math.abs(x-previous.x0)/105:Math.min(reversals/3,travel/240));
  return {progress,done:progress>=1,next};
}
