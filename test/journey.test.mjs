import {test} from 'node:test';
import assert from 'node:assert/strict';
import { seed, calculateDeparture, formatSeoul, guidance, nextStage } from '../src/journey.mjs';
const now=new Date('2026-12-10T10:43:00Z');
test('arrival buffer and commute determine departure',()=>{
  const s=seed('builder',now);
  assert.equal(formatSeoul(calculateDeparture(s)),'18:46');
  assert.equal(formatSeoul(calculateDeparture({...s,delay_minutes:13})),'18:33');
});
test('departure alert stops after leaving or arrival',()=>{
  const s=seed('builder',now);s.depart_at=calculateDeparture(s);
  assert.match(guidance(s,Date.parse(s.depart_at)),/지금 출발/);
  assert.doesNotMatch(guidance({...s,stage:'arrived'},Date.parse(s.depart_at)),/지금 출발/);
  assert.equal(nextStage('arrived'),'attended');
  assert.equal(nextStage('attended'),'attended');
});
test('Seoul date rolls over safely',()=>{
  const s=seed('tour',new Date('2026-12-10T23:05:00Z'));
  assert.equal(s.event_at,'2026-12-12T01:30:00.000Z');
});
