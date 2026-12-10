export const themes={
  cinema:{name:'시네마'},
  horror:{name:'호러',float:['문이','닫힌다.','아직 5분. 복도 끝 불이 하나씩 꺼진다.'],ice:['뒤돌지','마.','문 닫히기 전에.'],cut:['그 길은','막혔다.','불이 꺼진 쪽 말고, 다른 길로.'],arrived:['살았다.','도착.','문 뒤에는 아무것도 없었다. 아마도.']},
  thriller:{name:'스릴러',float:['작전','5분 전.','출구를 확인해. 시계는 멈추지 않아.'],ice:['시간','끝.','지금 움직여. 다음 신호는 없어.'],cut:['경로를','바꿔.','계획 A 폐기. 계획 B로 전환.'],arrived:['임무','완료.','목적지에 도착했습니다.']},
  comic:{name:'코믹',float:['신발아,','출동!','신발: 저 먼저 나갑니다?'],ice:['지각이','쫓아온다!','지금 나가면 아직 주인공입니다.'],cut:['길 막힘!','우회!','이 루트에선 다음 화까지 걸려요.'],arrived:['짠!','도착!','페이지를 넘기기도 전에 도착했습니다.']},
  romance:{name:'로맨스',float:['꽃잎이','부른다.','벚꽃이 다 떨어지기 전에, 만나러 가요.'],ice:['그대에게','가는 길.','지금 출발하면 기다리게 하지 않을 수 있어요.'],cut:['길만','바꿔요.','조금 돌아가도, 만나는 곳은 같아요.'],arrived:['드디어','만났다.','마지막 꽃잎이 내려앉는 곳.']},
};
export const themeName='departure-cue-theme';
export function normalizeTheme(value){
  return typeof value==='string'&&Object.hasOwn(themes,value)?value:'cinema';
}
export function copyForTheme(theme,scene,base){
  const text=themes[normalizeTheme(theme)][scene];
  return text?{...base,lead:text[0],hit:text[1],quote:text[2]}:base;
}

export function shakeGesture(previous,sample,time){
  const spin=sample?.rotationRate, move=sample?.acceleration;
  const reading=[['alpha',spin?.alpha,105],['beta',spin?.beta,105],['gamma',spin?.gamma,105],['x',move?.x,9],['y',move?.y,9],['z',move?.z,9]]
    .filter(([,value])=>Number.isFinite(value));
  if(!reading.length)return {next:null,done:false};
  let p=previous&&time-previous.start<=1350?previous:null;
  const dominant=(p?reading.find(([axis,value,limit])=>axis===p.axis&&Math.abs(value)>=limit):null)||
    reading.sort((a,b)=>Math.abs(b[1]/b[2])-Math.abs(a[1]/a[2]))[0];
  const [axis,value,min]=dominant;
  if(Math.abs(value)<min)return {next:p,done:false};
  const sign=Math.sign(value);
  if(!p||p.axis!==axis)return {next:{axis,sign,flips:0,start:time,last:time},done:false};
  if(p.sign===sign||time-p.last<55)return {next:p,done:false};
  p={...p,sign,last:time,flips:p.flips+1};
  return {next:p,done:p.flips>=3};
}
