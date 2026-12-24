import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';
const url=process.argv[2]??'http://127.0.0.1:4179/?perf=1',label=process.argv[3]??'production';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.route('**/assets/host-*.js',r=>r.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 await page.route('**/src/controller/host.ts',r=>r.fulfill({contentType:'application/javascript',body:'export class PhoneHost { tick(){} show(){} hide(){} }'}));
 page.on('request',r=>{if(!r.url().startsWith(new URL(url).origin)&&!r.url().startsWith('data:'))external.push(r.url());});
 const start=Date.now();await page.goto(url);await page.locator('.start-button').click();const loadMs=Date.now()-start;await page.locator('[data-team="0"]').click();await page.waitForTimeout(2000);await page.keyboard.press('k');await page.waitForTimeout(800);
 const stats=await page.evaluate(async()=>{
  const {renderer:r,match:m}=window.__classico,frames=[];let previous=performance.now();
  await new Promise(resolve=>{const tick=now=>{frames.push(now-previous);previous=now;if(frames.length<360)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});
  const sorted=frames.slice(1).sort((a,b)=>a-b),mean=sorted.reduce((a,b)=>a+b)/sorted.length;
  let invalid=0,weightError=0;const lods=[];
  for(const p of r.players){
   const g=p.body.geometry,weights=g.getAttribute('skinWeight');for(let i=0;i<weights.count;i++)weightError=Math.max(weightError,Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1));
   p.root.updateMatrixWorld(true);for(const b of p.bones)if(!b.matrixWorld.elements.every(Number.isFinite))invalid++;
   lods.push({level:p.lodLevel,triangles:g.index.count/3});
  }
  return {phase:m.phase,fps:1000/mean,meanMs:mean,p95:sorted[Math.floor(sorted.length*.95)],calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,textures:r.renderer.info.memory.textures,geometries:r.renderer.info.memory.geometries,invalid,weightError,lods,rendererSize:[r.renderer.domElement.width,r.renderer.domElement.height]};
 });
 await page.screenshot({path:`artifacts/authored-${label}.png`});
 const initial=await page.evaluate(()=>({x:window.__classico.match.controlled.x,z:window.__classico.match.controlled.z,id:window.__classico.match.controlled.id}));
 await page.keyboard.down('w');await page.waitForTimeout(650);await page.keyboard.up('w');
 const moved=await page.evaluate(p=>{const q=window.__classico.match.players[p.id];return Math.hypot(q.x-p.x,q.z-p.z);},initial);
 await page.keyboard.press('Escape');const paused=await page.evaluate(()=>window.__classico.match.paused);
 const result={url,loadMs,errors,external,stats,moved,paused};writeFileSync(`artifacts/authored-${label}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 if(errors.length||external.length||stats.invalid||stats.weightError>.001||!paused||moved<.05)process.exitCode=1;
}finally{await browser.close();}
