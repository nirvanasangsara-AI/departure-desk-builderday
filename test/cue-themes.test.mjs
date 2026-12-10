import test from 'node:test';
import assert from 'node:assert/strict';
import {themes,normalizeTheme,copyForTheme,shakeGesture} from '../src/cue-themes.mjs';

test('all four genre presets have independent copy while retaining the real destination and action',()=>{
  const base={lead:'앞',hit:'으로',detail:'17:46 · 테헤란로 419',action:'지금 출발한다'};
  assert.equal(normalizeTheme('constructor'),'cinema');
  assert.equal(copyForTheme('cinema','float',base),base);
  assert.deepEqual(Object.keys(themes),['cinema','horror','thriller','comic','romance']);
  for(const s of ['float','ice','cut','arrived']){
    const lines=Object.keys(themes).slice(1).map(t=>copyForTheme(t,s,base));
    assert.equal(new Set(lines.map(x=>x.quote)).size,4);
    assert.ok(lines.every(x=>x.detail===base.detail&&x.action===base.action));
  }
});
test('motion intent requires three rapid alternating changes on one sensor axis',()=>{
  let p=null;
  for(const [i,n] of [124,-139,156,-164].entries()){
    const r=shakeGesture(p,{rotationRate:{beta:n}},100+i*150);
    assert.equal(r.done,i===3);p=r.next;
  }
  p=null;
  for(const [i,n] of [30,-35,40,-30,122,-140,155,-160].entries()){
    const r=shakeGesture(p,{rotationRate:{gamma:n}},100+i*1600);
    assert.equal(r.done,false);p=r.next;
  }
  assert.equal(shakeGesture(null,{rotationRate:null,acceleration:null},1350).done,false);
});
