import assert from 'node:assert/strict';
import {test} from 'node:test';
import {routeSteps,stepAt,journeyRouteKey,gestureStart,gestureMove} from '../src/route-guide.mjs';
test('route begins at the demo parking spot and ends at room 307',()=>{
  assert.deepEqual(routeSteps('builder').map(([name])=>name),['지하 2층 · D-12','라임타워 B동','3층','307호']);
  assert.equal(stepAt('builder',-1),0);assert.equal(stepAt('builder',5),3);
  assert.notEqual(journeyRouteKey({preset:'builder',event_at:'first'}),journeyRouteKey({preset:'builder',event_at:'next'}));
});
test('touch dismissal requires a deliberate horizontal drag',()=>{
  const g=gestureStart(70,100);
  assert.equal(gestureMove(g,81,200,'touch').done,false);
  assert.equal(gestureMove(g,172,200,'touch').done,false);
  assert.equal(gestureMove(g,177,200,'touch').done,true);
  assert.equal(gestureMove(g,177,2500,'touch').done,false);
});
test('mouse dismissal needs three rapid reversals; moving across once does not close',()=>{
  let g=gestureStart(10,100),result;
  assert.equal(gestureMove(g,390,130,'mouse').done,false);
  for(const [i,x] of [95,10,95,10].entries()){
    result=gestureMove(g,x,200+i*100,'mouse');g=result.next;
    assert.equal(result.done,i===3);
  }
});

test('real Seoul replay sends visitors to the verified exit and floor',()=>{
  const stops=routeSteps('seoul');
  assert.match(stops[0][0],/10번 출구/);
  assert.match(stops[1][1],/419번/);
  assert.equal(stops[2][0],'20층');
  assert.equal(stops[3][0],'AB180');
});
