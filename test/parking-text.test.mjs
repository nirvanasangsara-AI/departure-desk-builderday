import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseParking,stableParking} from '../src/parking-text.mjs';

test('normalizes real-looking multilingual parking signs',()=>{
  assert.equal(parseParking('PARKING\nＢ２층\nD−12'),'B2 D-12');
  assert.equal(parseParking('5F / AA 003'),'5F AA-003');
  assert.equal(parseParking('B2 D12'),'B2 D-12');
});
test('requires both identifiers and two identical normalized hits',()=>{
  for(const fragment of ['D-12','B2','B2 EXIT','AB2 D-12X','안내 데스크'])assert.equal(parseParking(fragment),null,fragment);
  assert.equal(stableParking(null,'B2 D-12'),null);
  assert.equal(stableParking('B2 D-12','B3 D-12'),null);
  assert.equal(stableParking('B2 D-12','B2 D-12'),'B2 D-12');
});
