import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/assets/host-*.js',r=>r.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 await page.goto('http://127.0.0.1:4179/?perf=1');await page.locator('.start-button').click();await page.locator('[data-team="0"]').click();
 for(const team of [0,1]){
  const receiver=await page.evaluate(team=>{
   window.__classico.begin(team);const {match:m}=window.__classico,dir=team===0?1:-1;m.phase='live';m.restart=null;
   for(const p of m.players)Object.assign(p,{x:-18*dir,z:p.slot%2?11:-11,vx:0,vz:0,cooldown:0,anim:'fall',animTime:-100});
   const p=m.players[team*5+4],q=m.players[team*5+2];Object.assign(p,{x:-15*dir,z:0,angle:dir*Math.PI/2,anim:'run',animTime:0});Object.assign(q,{x:-5*dir,z:0,angle:dir*Math.PI/2,vx:dir*4.5,anim:'run',animTime:0});
   Object.assign(m.ball,{x:p.x+dir*.5,z:0,y:.11,vx:0,vy:0,vz:0,owner:p.id,lastTouch:p.id});m.selected=p.id;return q.id;
  },team);
  await page.keyboard.down(team===0?'d':'a');await page.keyboard.down('Shift');await page.keyboard.press('i');
  await page.waitForFunction(id=>window.__classico.match.ball.owner===id,receiver,{timeout:5000});
  await page.keyboard.up(team===0?'d':'a');await page.keyboard.up('Shift');
  results.push(await page.evaluate(()=>{const m=window.__classico.match;return {team:m.human,owner:m.ball.owner,selected:m.selected,completed:m.report.completedPasses[m.human]};}));
 }
 await page.screenshot({path:'artifacts/through-review.png'});writeFileSync('artifacts/through-review.json',JSON.stringify({errors,results},null,2));console.log(JSON.stringify({errors,results}));if(errors.length)process.exitCode=1;
}finally{await browser.close();}
