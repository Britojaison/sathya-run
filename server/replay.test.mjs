import test from 'node:test'
import assert from 'node:assert/strict'
import { createSim, stepSim, computeScore } from '../src/sim/engine.ts'
import { seededRandom } from '../src/sim/random.ts'
test('recorded fixed ticks reproduce collision and score',()=>{
  const browser=createSim(),server=createSim(),a=seededRandom(42),b=seededRandom(42)
  let ticks=0
  while(++ticks<108000) if(stepSim(browser,1/60,a).crashed) break
  for(let tick=1;tick<=ticks;tick++) assert.equal(stepSim(server,1/60,b).crashed,tick===ticks)
  assert.deepEqual(server,browser)
  assert.equal(computeScore(server.distance,server.count),computeScore(browser.distance,browser.count))
})
