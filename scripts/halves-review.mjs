import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';

const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],results=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/assets/host-*.js',r=>r.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 await page.goto('http://127.0.0.1:4181/?perf=1');await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();
 for(const team of [0,1]){
  await page.evaluate(team=>{
   window.__classico.begin(team);const m=window.__classico.match;m.phase='live';m.restart=null;m.remaining=.02;m.score=[2,1];
   for(const p of m.players)Object.assign(p,{x:0,z:p.team===team?11:-11,vx:0,vz:0,anim:'fall',animTime:-1000});
   const p=m.players[team*5+4];Object.assign(p,{x:0,z:0,anim:'run'});Object.assign(m.ball,{x:.5,z:0,y:.11,owner:p.id,lastTouch:p.id});m.selected=p.id;
  },team);
  await page.waitForFunction(()=>window.__classico.match.lastPlay);
  await page.locator('#phase-title').filter({hasText:'ÚLTIMO LANCE'}).waitFor();
  await page.evaluate(()=>{const m=window.__classico.match;Object.assign(m.ball,{owner:null,x:0,z:12.8});m.checkRules({...m.ball,z:12.4});});
  await page.locator('#period').filter({hasText:'INT'}).waitFor();
  assert.equal(await page.locator('#clock').innerText(),'00:00');
  await page.screenshot({path:`artifacts/halves-interval-${team}.png`});
  await page.waitForFunction(()=>window.__classico.match.half===2);
  await page.locator('#period').filter({hasText:'2º T'}).waitFor();
  const result=await page.evaluate(()=>{
   const m=window.__classico.match;m.paused=true;
   return {human:m.human,half:m.half,remaining:m.remaining,score:m.score,directions:[m.direction(0),m.direction(1)],kickoff:m.restart?.team,wings:m.players.filter(p=>p.slot===2||p.slot===3).map(p=>({id:p.id,x:p.x,z:p.z,dir:p.attackDirection})),clock:document.querySelector('#clock').textContent};
  });
  assert.equal(result.half,2);assert.equal(result.remaining,120);assert.deepEqual(result.score,[2,1]);assert.deepEqual(result.directions,[-1,1]);assert.equal(result.kickoff,1-team);assert.equal(result.clock,'02:00');
  for(const p of result.wings)assert.ok(p.z*p.dir*(p.id%5===2?-1:1)>0);
  results.push(result);await page.screenshot({path:`artifacts/halves-second-${team}.png`});
 }
 writeFileSync('artifacts/halves-review.json',JSON.stringify({errors,results},null,2));console.log(JSON.stringify({errors,results}));assert.equal(errors.length,0);
}finally{await browser.close();}
